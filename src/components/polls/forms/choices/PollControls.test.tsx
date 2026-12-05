import { describe, it, expect, vi, beforeEach } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { Poll, DiscordUserProfile } from "@/types/jocasta";
import { PollControls } from "@/components/polls/forms/choices/PollControls";
import { useDraft } from "@/hooks/useDraft";
import { pollFieldsEqual } from "@/utils/polls";

const { authState, getPollVotesMock } = vi.hoisted(() => ({
  authState: {
    user: null as import("@/types/jocasta").DiscordUserProfile | null,
  },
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

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

const manager: DiscordUserProfile = {
  id: "111",
  username: "manager",
  isManager: true,
  guilds: [{ id: "1", name: "Marvel" }],
};

function basePoll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 1,
    question: "Best hero?",
    published: false,
    active: false,
    guild_id: BigInt(1),
    choices: ["Iron Man", "Thor"],
    votes: [],
    total_votes: 0,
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

// Mirrors PollCard's wiring: in edit mode the poll object passed to
// PollControls carries the DRAFT show_voting and changes funnel through
// setField so the draft flips and turns dirty (the save flow then includes
// show_voting). The votes button toggles the draft in edit mode and the
// local view state in view mode. In view mode the poll object carries the
// STORED poll.show_voting, so a discarded draft never leaks into view mode.
// An injected onShowVotingChange spy replaces the setField handler in edit
// mode (verifying the callback contract); in view mode it is passed straight
// through to verify it is never invoked there.
function EditablePollControlsHarness({
  poll,
  editing = true,
  onShowVotingChange,
}: {
  poll: Poll;
  editing?: boolean;
  onShowVotingChange?: (checked: boolean) => void;
}) {
  const { draft, setField, dirty } = useDraft(poll, pollFieldsEqual);
  const [showVotes, setShowVotes] = useState(poll.show_voting);
  const handleShowVotingChange =
    onShowVotingChange ??
    ((checked: boolean) => setField("show_voting", checked));
  return (
    <>
      <PollControls
        poll={{
          ...poll,
          show_voting: editing ? draft.show_voting : poll.show_voting,
        }}
        showVotes={showVotes}
        setShowVotes={setShowVotes}
        editing={editing}
        onShowVotingChange={
          editing ? handleShowVotingChange : onShowVotingChange
        }
      />
      <span data-testid="view-show-votes">{String(showVotes)}</span>
      <span data-testid="draft-show-voting">{String(draft.show_voting)}</span>
      <span data-testid="draft-dirty">{String(dirty)}</span>
    </>
  );
}

function getVotesButton() {
  return screen.getByRole("button", { name: /votes/i });
}

describe("PollControls show voting toggle", () => {
  beforeEach(() => {
    authState.user = null;
    getPollVotesMock.mockReset();
  });

  it("edit mode with voting enabled shows Votes: Visible and clicking calls onShowVotingChange(false)", () => {
    const onShowVotingChange = vi.fn();
    render(
      <EditablePollControlsHarness
        poll={basePoll()}
        onShowVotingChange={onShowVotingChange}
      />
    );

    const button = getVotesButton();
    expect(button).toHaveTextContent("Votes: Visible");
    expect(button.querySelector("svg.lucide-eye")).toBeInTheDocument();

    fireEvent.click(button);

    expect(onShowVotingChange).toHaveBeenCalledTimes(1);
    expect(onShowVotingChange).toHaveBeenCalledWith(false);
  });

  it("edit mode with voting disabled keeps the button enabled and clicking calls onShowVotingChange(true)", () => {
    const onShowVotingChange = vi.fn();
    render(
      <EditablePollControlsHarness
        poll={basePoll({ show_voting: false })}
        onShowVotingChange={onShowVotingChange}
      />
    );

    const button = getVotesButton();
    expect(button).not.toBeDisabled();
    expect(button).toHaveTextContent("Votes: Hidden");
    expect(button).not.toHaveTextContent("Votes are hidden");
    expect(button.querySelector("svg.lucide-eye-closed")).toBeInTheDocument();

    fireEvent.click(button);

    expect(onShowVotingChange).toHaveBeenCalledTimes(1);
    expect(onShowVotingChange).toHaveBeenCalledWith(true);
  });

  it("edit-mode clicks flip the draft show_voting without touching the local view state", () => {
    render(<EditablePollControlsHarness poll={basePoll()} />);

    const button = getVotesButton();
    expect(screen.getByTestId("draft-show-voting")).toHaveTextContent("true");
    expect(screen.getByTestId("draft-dirty")).toHaveTextContent("false");
    expect(screen.getByTestId("view-show-votes")).toHaveTextContent("true");

    fireEvent.click(button);

    expect(screen.getByTestId("draft-show-voting")).toHaveTextContent("false");
    expect(screen.getByTestId("draft-dirty")).toHaveTextContent("true");
    expect(screen.getByTestId("view-show-votes")).toHaveTextContent("true");
    expect(button).toHaveTextContent("Votes: Hidden");
  });

  it("view-mode clicks toggle the local view state and never call onShowVotingChange", () => {
    const onShowVotingChange = vi.fn();
    render(
      <EditablePollControlsHarness
        poll={basePoll()}
        editing={false}
        onShowVotingChange={onShowVotingChange}
      />
    );

    const button = getVotesButton();
    expect(button).toHaveTextContent("Hide Votes");

    fireEvent.click(button);

    expect(screen.getByTestId("view-show-votes")).toHaveTextContent("false");
    expect(button).toHaveTextContent("Show Votes");
    expect(onShowVotingChange).not.toHaveBeenCalled();
  });

  it("view mode with voting disabled stays locked", () => {
    render(
      <EditablePollControlsHarness
        poll={basePoll({ show_voting: false })}
        editing={false}
      />
    );

    const button = getVotesButton();
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Votes are hidden");
  });

  it("renders the stored show_voting in view mode after a discard", () => {
    const poll = basePoll();
    const view = render(<EditablePollControlsHarness poll={poll} />);

    fireEvent.click(getVotesButton());
    expect(screen.getByTestId("draft-show-voting")).toHaveTextContent("false");
    expect(screen.getByTestId("draft-dirty")).toHaveTextContent("true");

    // Exiting edit mode discards the edits; view mode must render the stored
    // poll.show_voting, not the discarded draft value.
    view.rerender(<EditablePollControlsHarness poll={poll} editing={false} />);

    const button = getVotesButton();
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveTextContent("Votes are hidden");
  });

  it("view mode forwards a manager reveal: the hidden-votes button fetches and reports tallies", async () => {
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
      <PollControls
        poll={basePoll({ show_voting: false })}
        showVotes={false}
        setShowVotes={setShowVotes}
        editing={false}
        onManagerVotesFetched={onManagerVotesFetched}
      />
    );

    const button = screen.getByRole("button", {
      name: /^show hidden votes$/i,
    });
    expect(button).toBeEnabled();

    fireEvent.click(button);

    await waitFor(() =>
      expect(onManagerVotesFetched).toHaveBeenCalledWith([2, 1])
    );
    expect(getPollVotesMock).toHaveBeenCalledWith(1);
    expect(setShowVotes).toHaveBeenCalledWith(true);
  });
});
