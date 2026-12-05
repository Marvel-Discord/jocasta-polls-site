import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import { Theme } from "@radix-ui/themes";
import type { Poll, DiscordUserProfile } from "@/types/jocasta";
import {
  ShowVotesButton,
  talliesToVoteCounts,
} from "@/components/polls/forms/choices/ShowVotesButton";
import { Choices } from "@/components/polls/forms/choices/Choices";

const { authState, getPollVotesMock, toastErrorMock } = vi.hoisted(() => ({
  authState: { user: null as import("@/types/jocasta").DiscordUserProfile | null },
  getPollVotesMock: vi.fn(),
  toastErrorMock: vi.fn(),
}));

vi.mock("@/contexts/AuthProvider", () => ({
  useAuthContext: () => authState,
}));

vi.mock("sonner", () => ({
  toast: { error: toastErrorMock },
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

const manager: DiscordUserProfile = {
  id: "111",
  username: "manager",
  isManager: true,
  guilds: [{ id: "1", name: "Marvel" }],
};

const member: DiscordUserProfile = {
  id: "222",
  username: "member",
  isManager: false,
  guilds: [{ id: "1", name: "Marvel" }],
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

const hiddenPoll = basePoll({ show_voting: false, votes: null });

function setShowVotesSpy() {
  return vi.fn<React.Dispatch<React.SetStateAction<boolean>>>(() => {});
}

function renderButton(poll: Poll, showVotes = false, editing = false) {
  return render(
    <ShowVotesButton
      poll={poll}
      showVotes={showVotes}
      setShowVotes={setShowVotesSpy()}
      editing={editing}
    />
  );
}

describe("talliesToVoteCounts", () => {
  it("maps tallies into a per-choice count array sized to the poll's choices", () => {
    expect(
      talliesToVoteCounts(
        [
          { choice: 0, votes: 2 },
          { choice: 1, votes: 1 },
        ],
        2
      )
    ).toEqual([2, 1]);
  });

  it("zero-fills choices with no tallies", () => {
    expect(talliesToVoteCounts([{ choice: 1, votes: 3 }], 3)).toEqual([0, 3, 0]);
  });

  it("returns all zeros for empty tallies", () => {
    expect(talliesToVoteCounts([], 2)).toEqual([0, 0]);
  });

  it("ignores out-of-range choices like the API serializer does", () => {
    expect(
      talliesToVoteCounts(
        [
          { choice: 0, votes: 1 },
          { choice: 5, votes: 9 },
          { choice: -1, votes: 4 },
        ],
        2
      )
    ).toEqual([1, 0]);
  });
});

describe("ShowVotesButton manager reveal gating", () => {
  it("stays enabled with 'Show Hidden Votes' for a manager on a hidden poll", () => {
    authState.user = manager;
    renderButton(hiddenPoll);
    const button = screen.getByRole("button", {
      name: /^show hidden votes$/i,
    });
    expect(button).toBeEnabled();
    expect(button.querySelector("svg.lucide-eye-closed")).toBeInTheDocument();
  });

  it("is disabled with 'Votes are hidden' for a non-manager on a hidden poll", () => {
    authState.user = member;
    renderButton(hiddenPoll);
    const button = screen.getByRole("button", { name: /votes are hidden/i });
    expect(button).toBeDisabled();
  });

  it("is disabled for an anonymous visitor on a hidden poll", () => {
    authState.user = null;
    renderButton(hiddenPoll);
    expect(
      screen.getByRole("button", { name: /votes are hidden/i })
    ).toBeDisabled();
  });

  it("edit mode on a hidden poll shows the enabled draft 'Votes: Hidden' toggle, never the manager wording", () => {
    authState.user = manager;
    renderButton(hiddenPoll, false, true);
    const button = screen.getByRole("button", { name: /^votes: hidden$/i });
    expect(button).toBeEnabled();
    expect(
      button.querySelector("svg.lucide-eye-closed")
    ).toBeInTheDocument();
  });

  it("stays enabled for a manager on a visible poll", () => {
    authState.user = manager;
    renderButton(basePoll());
    expect(
      screen.getByRole("button", { name: /show votes/i })
    ).toBeEnabled();
  });
});

describe("ShowVotesButton manager reveal fetch", () => {
  beforeEach(() => {
    getPollVotesMock.mockReset();
  });

  it("clicking fetches the tallies, reports mapped counts, and shows votes", async () => {
    authState.user = manager;
    getPollVotesMock.mockResolvedValueOnce([
      { choice: 0, votes: 2 },
      { choice: 1, votes: 1 },
    ]);
    const onManagerVotesFetched = vi.fn();
    const setShowVotes = vi.fn<React.Dispatch<React.SetStateAction<boolean>>>(
      () => {}
    );

    render(
      <ShowVotesButton
        poll={hiddenPoll}
        showVotes={false}
        setShowVotes={setShowVotes}
        onManagerVotesFetched={onManagerVotesFetched}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /^show hidden votes$/i })
    );

    await waitFor(() =>
      expect(onManagerVotesFetched).toHaveBeenCalledWith([2, 1])
    );
    expect(getPollVotesMock).toHaveBeenCalledWith(hiddenPoll.id);
    expect(setShowVotes).toHaveBeenCalledWith(true);
  });

  it("toggling revealed votes back to hidden does not fetch again", async () => {
    authState.user = manager;
    getPollVotesMock.mockResolvedValueOnce([
      { choice: 0, votes: 2 },
      { choice: 1, votes: 1 },
    ]);
    const onManagerVotesFetched = vi.fn();
    const setShowVotes = vi.fn<React.Dispatch<React.SetStateAction<boolean>>>(
      () => {}
    );

    const { rerender } = render(
      <ShowVotesButton
        poll={hiddenPoll}
        showVotes={false}
        setShowVotes={setShowVotes}
        onManagerVotesFetched={onManagerVotesFetched}
      />
    );
    fireEvent.click(
      screen.getByRole("button", { name: /^show hidden votes$/i })
    );
    await waitFor(() =>
      expect(onManagerVotesFetched).toHaveBeenCalledWith([2, 1])
    );

    rerender(
      <ShowVotesButton
        poll={hiddenPoll}
        showVotes={true}
        setShowVotes={setShowVotes}
        onManagerVotesFetched={onManagerVotesFetched}
      />
    );
    const hideButton = screen.getByRole("button", {
      name: /^hide hidden votes$/i,
    });
    expect(hideButton).toBeEnabled();
    expect(hideButton.querySelector("svg.lucide-eye")).toBeInTheDocument();
    fireEvent.click(hideButton);

    expect(getPollVotesMock).toHaveBeenCalledTimes(1);
    expect(onManagerVotesFetched).toHaveBeenCalledTimes(1);
  });
});

// Mirrors PollCard's wiring: the button reports fetched tallies upward, and
// the parent feeds them into the Choices machinery exactly like poll.votes.
function RevealHarness({ poll }: { poll: Poll }) {
  const [showVotes, setShowVotes] = useState(false);
  const [revealedVotes, setRevealedVotes] = useState<number[] | null>(null);
  return (
    <Theme>
      <ShowVotesButton
        poll={poll}
        showVotes={showVotes}
        setShowVotes={setShowVotes}
        onManagerVotesFetched={setRevealedVotes}
      />
      <Choices
        poll={revealedVotes ? { ...poll, votes: revealedVotes } : poll}
        votes={revealedVotes ?? poll.votes}
        showVotes={showVotes}
        managerVotesRevealed={!!revealedVotes}
      />
    </Theme>
  );
}

describe("ShowVotesButton manager reveal rendering", () => {
  beforeEach(() => {
    getPollVotesMock.mockReset();
  });

  it("a successful fetch renders the tallies as percentages via the choices machinery", async () => {
    authState.user = manager;
    getPollVotesMock.mockResolvedValueOnce([
      { choice: 0, votes: 2 },
      { choice: 1, votes: 1 },
    ]);

    render(<RevealHarness poll={hiddenPoll} />);

    expect(screen.queryByText("67%")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /^show hidden votes$/i })
    );

    expect(await screen.findByText("67%")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();
    const hideButton = screen.getByRole("button", {
      name: /^hide hidden votes$/i,
    });
    expect(hideButton).toBeEnabled();
    expect(hideButton.querySelector("svg.lucide-eye")).toBeInTheDocument();
  });

  it("hidden percentages stay absent before the reveal and for non-managers", async () => {
    authState.user = member;

    render(<RevealHarness poll={hiddenPoll} />);

    expect(screen.getByRole("button", { name: /votes are hidden/i })).toBeDisabled();
    expect(screen.queryByText("67%")).not.toBeInTheDocument();
    expect(screen.queryByText("33%")).not.toBeInTheDocument();
  });

  it("a failed fetch (e.g. 403 for a stale manager role) degrades to the hidden presentation", async () => {
    authState.user = manager;
    getPollVotesMock.mockRejectedValueOnce(
      new Error("Request failed with status code 403")
    );

    render(<RevealHarness poll={hiddenPoll} />);

    fireEvent.click(
      screen.getByRole("button", { name: /^show hidden votes$/i })
    );

    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledTimes(1));
    // The message must not leak any vote data.
    expect(toastErrorMock.mock.calls[0][0]).not.toMatch(/[0-9]/);

    expect(
      await screen.findByRole("button", { name: /votes are hidden/i })
    ).toBeDisabled();
    expect(screen.queryByText("67%")).not.toBeInTheDocument();
    expect(screen.getByText("Iron Man")).toBeInTheDocument();
  });
});
