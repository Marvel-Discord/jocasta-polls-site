import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";
import type { Poll, DiscordUserProfile, PollInfo } from "@/types/jocasta";
import { PollCard } from "@/components/polls/main/poll";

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
