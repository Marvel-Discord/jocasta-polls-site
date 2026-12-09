import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";
import type { Poll, DiscordUserProfile, PollInfo, Tag } from "@/types/jocasta";
import { PollCard } from "@/components/polls/main/poll";
import { TagProvider, useTagContext } from "@/contexts/TagContext";
import { EditState } from "@/types/states";

const { authState, getPollVotesMock } = vi.hoisted(() => ({
  authState: { user: null as import("@/types/jocasta").DiscordUserProfile | null },
  getPollVotesMock: vi.fn(),
}));

vi.mock("@/contexts/AuthProvider", () => ({
  useAuthContext: () => authState,
}));

vi.mock("@/api/polls/votes", () => ({
  getPollVotes: getPollVotesMock,
  postVote: vi.fn(),
  getUserVotes: vi.fn(),
}));

vi.mock("@/api/polls/tags", () => ({
  getTags: vi.fn(),
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));

import { createTag, getTags, updateTag } from "@/api/polls/tags";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/contexts/ChannelsContext", () => ({
  useChannels: () => ({
    channels: [],
    getChannelName: () => undefined,
    loading: false,
    error: null,
  }),
}));

// jsdom lacks ResizeObserver, which the Radix Select rendered in edit mode
// (via the card header's tag picker) requires.
globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  (class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver);

// jsdom lacks the Pointer Capture API Radix Select uses, plus scrollIntoView
// for its content positioning.
Element.prototype.hasPointerCapture = () => false;
Element.prototype.releasePointerCapture = () => {};
Element.prototype.setPointerCapture = () => {};
Element.prototype.scrollIntoView = () => {};

const manager: DiscordUserProfile = {
  id: "111",
  username: "manager",
  isManager: true,
  guilds: [{ id: "1", name: "Marvel" }],
};

const guild: PollInfo = {
  guild_id: BigInt(1),
  default_channel_id: BigInt(2),
  manage_channel_id: [],
  manager_role_id: [],
  default_colour: null,
  fallback_channel_id: null,
};

function basePoll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 1,
    question: "Best hero?",
    published: true,
    active: true,
    guild_id: BigInt(1),
    choices: ["Iron Man", "Thor"],
    votes: null,
    total_votes: 3,
    start_time: new Date("2026-08-01T12:00:00Z"),
    end_time: null,
    num: null,
    message_id: null,
    crosspost_message_ids: [],
    tag: 5,
    image: null,
    description: null,
    thread_question: null,
    show_question: true,
    show_options: true,
    show_voting: true,
    fallback: false,
    ...overrides,
  };
}

describe("PollCard manager hidden-votes reveal", () => {
  beforeEach(() => {
    getPollVotesMock.mockReset();
  });

  it("a manager on a hidden poll sees 'Show Hidden Votes' by default and a click fetches and renders the tallies", async () => {
    authState.user = manager;
    getPollVotesMock.mockResolvedValueOnce([
      { choice: 0, votes: 2 },
      { choice: 1, votes: 1 },
    ]);

    render(
      <Theme>
        <PollCard poll={basePoll({ show_voting: false, votes: null })} guild={guild} />
      </Theme>
    );

    // Default: never revealed — no tallies render and the manager-worded
    // reveal button (EyeClosed icon) shows.
    expect(screen.queryByText("67%")).not.toBeInTheDocument();
    const revealButton = screen.getByRole("button", {
      name: /^show hidden votes$/i,
    });
    expect(revealButton).toBeEnabled();
    expect(
      revealButton.querySelector("svg.lucide-eye-closed")
    ).toBeInTheDocument();
    fireEvent.click(revealButton);

    expect(getPollVotesMock).toHaveBeenCalledWith(1);
    expect(await screen.findByText("67%")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();
    const hideButton = screen.getByRole("button", {
      name: /^hide hidden votes$/i,
    });
    expect(hideButton).toBeEnabled();
    expect(hideButton.querySelector("svg.lucide-eye")).toBeInTheDocument();
  });

  it("a non-manager gets no fetch and no tallies on a hidden poll", () => {
    authState.user = null;

    render(
      <Theme>
        <PollCard poll={basePoll({ show_voting: false, votes: null })} guild={guild} />
      </Theme>
    );

    expect(
      screen.getByRole("button", { name: /votes are hidden/i })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /votes are hidden/i }));
    expect(getPollVotesMock).not.toHaveBeenCalled();
    expect(screen.queryByText("67%")).not.toBeInTheDocument();
  });

  it("entering edit mode after a manager reveal drops the revealed tallies", async () => {
    authState.user = manager;
    getPollVotesMock.mockResolvedValueOnce([
      { choice: 0, votes: 2 },
      { choice: 1, votes: 1 },
    ]);

    const poll = basePoll({ show_voting: false, votes: null });

    const { rerender } = render(
      <Theme>
        <PollCard poll={poll} guild={guild} />
      </Theme>
    );

    fireEvent.click(screen.getByRole("button", { name: /^show hidden votes$/i }));
    expect(await screen.findByText("67%")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();

    // The same mounted card (same poll id) flips to edit mode at runtime,
    // like PollList's editable={isPollEditable(poll)} does.
    rerender(
      <Theme>
        <PollCard poll={poll} guild={guild} editable />
      </Theme>
    );

    // Edit-mode rendering stays unchanged: no percents or tally bars from
    // the view-mode reveal, and the votes toggle resets to its edit-mode
    // initial state. The edit branch wins over the manager wording: the
    // draft-false toggle reads "Votes: Hidden" + EyeClosed and stays enabled.
    expect(screen.getByPlaceholderText("Question")).toBeInTheDocument();
    expect(screen.queryByText("67%")).not.toBeInTheDocument();
    expect(screen.queryByText("33%")).not.toBeInTheDocument();
    const editToggleButton = screen.getByRole("button", {
      name: /^votes: hidden$/i,
    });
    expect(editToggleButton).toBeEnabled();
    expect(
      editToggleButton.querySelector("svg.lucide-eye-closed")
    ).toBeInTheDocument();
  });
});

describe("PollCard show voting discard", () => {
  beforeEach(() => {
    getPollVotesMock.mockReset();
  });

  it("view mode reflects the stored show_voting after discarding an edit that hid votes", () => {
    authState.user = manager;
    const poll = basePoll({ show_voting: true, votes: null });

    const { rerender } = render(
      <Theme>
        <PollCard poll={poll} guild={guild} />
      </Theme>
    );

    // The same mounted card (same poll id) flips to edit mode at runtime,
    // like PollList's editable={isPollEditable(poll)} does.
    rerender(
      <Theme>
        <PollCard poll={poll} guild={guild} editable />
      </Theme>
    );

    // In edit mode the Show/Hide Votes button IS the show_voting draft
    // toggle: the stored value renders first, then a click hides the draft.
    const draftToggle = screen.getByRole("button", {
      name: /^votes: visible$/i,
    });
    expect(draftToggle).toBeEnabled();
    fireEvent.click(draftToggle);
    expect(
      screen.getByRole("button", { name: /^votes: hidden$/i })
    ).toBeEnabled();

    // Exit edit mode without saving: the discard must not leak the draft
    // show_voting into view mode.
    rerender(
      <Theme>
        <PollCard poll={poll} guild={guild} />
      </Theme>
    );

    expect(
      screen.queryByRole("button", { name: /votes are hidden/i })
    ).not.toBeInTheDocument();
    const showVotesButton = screen.getByRole("button", {
      name: /^show votes$/i,
    });
    expect(showVotesButton).toBeEnabled();

    // The stored show_voting is visible: clicking toggles the vote display
    // instead of triggering a manager reveal fetch.
    fireEvent.click(showVotesButton);
    expect(getPollVotesMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /hide votes/i })).toBeEnabled();
  });
});

// --- feat/tag-editing: header pill derives the tag from TagContext by id ---

function makeTag(id: number, name: string, colour: number | null): Tag {
  return {
    tag: id,
    name,
    guild_id: BigInt(1),
    channel_id: BigInt(2),
    crosspost_channels: [],
    crosspost_servers: [],
    current_num: null,
    colour,
    end_message: null,
    end_message_latest_ids: [],
    end_message_replace: false,
    end_message_role_ids: [],
    end_message_ping: false,
    end_message_self_assign: false,
    persistent: true,
  };
}

const tagFive = makeTag(5, "Best of 2026", 0x003366);
const tagSeven = makeTag(7, "Wakanda Forever", 0x003366);

type TagCtx = ReturnType<typeof useTagContext>;

let tagCtx: TagCtx | undefined;

function TagContextProbe({ onContext }: { onContext: (ctx: TagCtx) => void }) {
  onContext(useTagContext());
  return null;
}

const captureTagContext = (ctx: TagCtx) => {
  tagCtx = ctx;
};

describe("PollCard edit-mode tag live updates", () => {
  beforeEach(() => {
    vi.mocked(getTags).mockReset();
    vi.mocked(updateTag).mockReset();
    vi.mocked(createTag).mockReset();
    getPollVotesMock.mockReset();
    tagCtx = undefined;
  });

  it("renaming the selected tag updates the header pill without re-selecting (edit propagation)", async () => {
    authState.user = null;
    vi.mocked(getTags).mockResolvedValue([tagFive, tagSeven]);
    vi.mocked(updateTag).mockResolvedValue({
      ...tagSeven,
      name: "Wakanda Forever 2",
      colour: 0x336600,
    });
    const updatePoll = vi.fn();

    const poll = basePoll({ published: false, tag: 0 });

    const { rerender } = render(
      <Theme>
        <TagProvider>
          <TagContextProbe onContext={captureTagContext} />
          <PollCard poll={poll} guild={guild} updatePoll={updatePoll} />
        </TagProvider>
      </Theme>
    );

    // The same mounted card (same poll id) flips to edit mode at runtime,
    // like PollList's editable={isPollEditable(poll)} does.
    rerender(
      <Theme>
        <TagProvider>
          <TagContextProbe onContext={captureTagContext} />
          <PollCard poll={poll} guild={guild} editable updatePoll={updatePoll} />
        </TagProvider>
      </Theme>
    );

    // Select tag 7 via the header Select.
    const trigger = screen.getByRole("combobox");
    fireEvent.pointerDown(trigger, {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    fireEvent.click(
      await screen.findByRole("option", { name: "Wakanda Forever" })
    );

    // The draft receives the tag id (setField("tag", id) is unaffected).
    await waitFor(() =>
      expect(updatePoll).toHaveBeenLastCalledWith(
        expect.objectContaining({ tag: 7 }),
        EditState.UPDATE
      )
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Wakanda Forever");

    // Rename the selected tag through the context — what the tags modal does.
    const bgBefore = window.getComputedStyle(trigger).backgroundColor;
    await act(async () => {
      const result = await tagCtx!.updateExistingTag(7, {
        name: "Wakanda Forever 2",
        colour: 0x336600,
      });
      expect(result.success).toBe(true);
    });

    // The header pill shows the NEW name WITHOUT re-selecting.
    expect(screen.getByRole("combobox")).toHaveTextContent("Wakanda Forever 2");
    expect(screen.queryByText("Wakanda Forever")).not.toBeInTheDocument();

    // Secondary staleness: the pill colour tracks the updated tag.
    const bgAfter = window.getComputedStyle(trigger).backgroundColor;
    expect(bgAfter).not.toBe(bgBefore);
    expect(bgAfter).toBe("rgb(51, 102, 0)");
  });

  it("renaming the tag updates the static pill on a published poll in edit mode", async () => {
    authState.user = null;
    vi.mocked(getTags).mockResolvedValue([tagFive, tagSeven]);
    vi.mocked(updateTag).mockResolvedValue({
      ...tagFive,
      name: "Best of 2026 Q2",
    });

    const poll = basePoll({ published: true, tag: 5 });

    const { rerender } = render(
      <Theme>
        <TagProvider>
          <TagContextProbe onContext={captureTagContext} />
          <PollCard poll={poll} guild={guild} tag={tagFive} />
        </TagProvider>
      </Theme>
    );

    // PollList only renders cards once the provider's tags have loaded (the
    // tag prop itself comes from that context), so wait for the fetch before
    // entering edit mode.
    await waitFor(() => expect(Object.keys(tagCtx!.tags)).toHaveLength(2));

    rerender(
      <Theme>
        <TagProvider>
          <TagContextProbe onContext={captureTagContext} />
          <PollCard poll={poll} guild={guild} tag={tagFive} editable />
        </TagProvider>
      </Theme>
    );

    expect(screen.getByText("Best of 2026")).toBeInTheDocument();

    await act(async () => {
      const result = await tagCtx!.updateExistingTag(5, {
        name: "Best of 2026 Q2",
      });
      expect(result.success).toBe(true);
    });

    expect(screen.getByText("Best of 2026 Q2")).toBeInTheDocument();
    expect(screen.queryByText("Best of 2026")).not.toBeInTheDocument();
  });

  it("creating a tag adds it to the header Select options (creation propagation)", async () => {
    authState.user = null;
    vi.mocked(getTags).mockResolvedValue([tagFive]);
    const created = makeTag(9, "Torch Song", null);
    vi.mocked(createTag).mockResolvedValue(created);

    render(
      <Theme>
        <TagProvider>
          <TagContextProbe onContext={captureTagContext} />
          <PollCard poll={basePoll({ published: false, tag: 0 })} guild={guild} editable />
        </TagProvider>
      </Theme>
    );

    fireEvent.pointerDown(screen.getByRole("combobox"), {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    expect(await screen.findAllByRole("option")).toHaveLength(1);

    await act(async () => {
      const result = await tagCtx!.createNewTag({
        name: created.name,
        guild_id: created.guild_id,
        channel_id: created.channel_id,
        crosspost_channels: [],
        crosspost_servers: [],
        current_num: null,
        colour: null,
        end_message: null,
        end_message_latest_ids: [],
        end_message_replace: false,
        end_message_role_ids: [],
        end_message_ping: false,
        end_message_self_assign: false,
        persistent: true,
      });
      expect(result.success).toBe(true);
    });

    expect(
      await screen.findByRole("option", { name: "Torch Song" })
    ).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });
});
