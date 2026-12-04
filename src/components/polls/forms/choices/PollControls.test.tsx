import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { Poll } from "@/types/jocasta";
import { PollControls } from "@/components/polls/forms/choices/PollControls";
import { useDraft } from "@/hooks/useDraft";
import { pollFieldsEqual } from "@/utils/polls";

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

// Mirrors PollCard's wiring: the poll object passed to PollControls carries
// the DRAFT show_voting, and changes funnel through setField so the draft
// flips and turns dirty (the save flow then includes show_voting).
function EditablePollControlsHarness({
  poll,
  editing = true,
}: {
  poll: Poll;
  editing?: boolean;
}) {
  const { draft, setField, dirty } = useDraft(poll, pollFieldsEqual);
  return (
    <>
      <PollControls
        poll={{ ...poll, show_voting: draft.show_voting }}
        showVotes={draft.show_voting}
        setShowVotes={() => {}}
        editing={editing}
        onShowVotingChange={
          editing ? (checked) => setField("show_voting", checked) : undefined
        }
      />
      <span data-testid="draft-show-voting">{String(draft.show_voting)}</span>
      <span data-testid="draft-dirty">{String(dirty)}</span>
    </>
  );
}

function getShowVotingCheckbox() {
  return screen.getByRole("checkbox", { name: /show votes/i });
}

describe("PollControls show voting toggle", () => {
  it("renders the Show votes checkbox only in edit mode", () => {
    const { unmount } = render(<EditablePollControlsHarness poll={basePoll()} />);
    expect(getShowVotingCheckbox()).toBeInTheDocument();
    unmount();

    render(<EditablePollControlsHarness poll={basePoll()} editing={false} />);
    expect(
      screen.queryByRole("checkbox", { name: /show votes/i })
    ).not.toBeInTheDocument();
  });

  it("reflects the poll's current show_voting (unchecked when false)", () => {
    render(
      <EditablePollControlsHarness poll={basePoll({ show_voting: false })} />
    );
    expect(getShowVotingCheckbox()).not.toBeChecked();
  });

  it("clicking the checkbox flips the draft show_voting and marks the draft dirty", () => {
    render(<EditablePollControlsHarness poll={basePoll()} />);
    expect(getShowVotingCheckbox()).toBeChecked();
    expect(screen.getByTestId("draft-dirty")).toHaveTextContent("false");

    fireEvent.click(getShowVotingCheckbox());

    expect(screen.getByTestId("draft-show-voting")).toHaveTextContent("false");
    expect(screen.getByTestId("draft-dirty")).toHaveTextContent("true");
    expect(getShowVotingCheckbox()).not.toBeChecked();
  });
});
