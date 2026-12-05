import React, { type Dispatch, type SetStateAction, useState } from "react";
import { Text, Skeleton } from "@radix-ui/themes";
import { Eye, EyeClosed, Lock } from "lucide-react";
import { toast } from "sonner";
import type { Poll } from "@/types/jocasta";
import { getPollVotes, type PollVoteTally } from "@/api/polls/votes";
import { useAuthContext } from "@/contexts/AuthProvider";
import { ShowVotesButtonStyle } from "./styles";

/**
 * Maps the GET /polls/:pollId/votes tallies ({choice, votes}[]) into the
 * per-choice count array (number[]) that poll.votes and the vote-display
 * components expect. Out-of-range choices are ignored, matching the API
 * serializer's tally loop.
 */
export function talliesToVoteCounts(
  tallies: PollVoteTally[],
  choiceCount: number
): number[] {
  const counts = new Array<number>(choiceCount).fill(0);
  for (const tally of tallies) {
    if (tally.choice >= 0 && tally.choice < counts.length) {
      counts[tally.choice] = tally.votes;
    }
  }
  return counts;
}

interface ShowVotesButtonProps {
  editing?: boolean;
  onManagerVotesFetched?: (votes: number[]) => void;
  poll: Poll;
  setShowVotes: Dispatch<SetStateAction<boolean>>;
  showVotes: boolean;
  onShowVotingChange?: (checked: boolean) => void;
}

export function ShowVotesButton({
  editing = false,
  onManagerVotesFetched,
  poll,
  setShowVotes,
  showVotes,
  onShowVotingChange,
}: ShowVotesButtonProps) {
  const { user } = useAuthContext();
  const [revealDenied, setRevealDenied] = useState(false);
  const showVoting = poll?.show_voting;

  // Managers may reveal hidden tallies on demand (view-only); non-manager
  // visitors keep the previous always-disabled behavior. A failed fetch
  // (e.g. 403 for a stale manager role) revokes the reveal for this visit,
  // restoring the disabled/hidden presentation. Edit mode never reveals:
  // the button is always enabled there and toggles the show_voting draft.
  const managerCanReveal =
    !editing && !showVoting && !!user?.isManager && !revealDenied;

  const handleClick = async () => {
    if (editing) {
      onShowVotingChange?.(!poll.show_voting);
      return;
    }
    if (managerCanReveal && !showVotes) {
      // On-demand, view-only fetch of hidden tallies (the API 403s for
      // non-managers; the poll itself is never modified).
      try {
        const tallies = await getPollVotes(poll.id);
        onManagerVotesFetched?.(
          talliesToVoteCounts(tallies, poll.choices.length)
        );
        setShowVotes(true);
      } catch {
        toast.error("Could not load votes for this poll.");
        setRevealDenied(true);
      }
      return;
    }
    setShowVotes((prev) => !prev);
  };

  return (
    <ShowVotesButtonStyle
      onClick={handleClick}
      disabled={!showVoting && !editing && !managerCanReveal}
    >
      {editing ? (
        showVoting ? (
          <>
            Votes: Visible
            <Eye size="0.8rem" />
          </>
        ) : (
          <>
            Votes: Hidden
            <EyeClosed size="0.8rem" />
          </>
        )
      ) : showVotes ? (
        <>
          {showVoting ? "Hide Votes" : "Hide Hidden Votes"}
          <Eye size="0.8rem" />
        </>
      ) : !showVoting && !managerCanReveal ? (
        <>
          Votes are hidden
          <Lock size="0.8rem" />
        </>
      ) : (
        <>
          {showVoting ? "Show Votes" : "Show Hidden Votes"}
          <EyeClosed size="0.8rem" />
        </>
      )}
    </ShowVotesButtonStyle>
  );
}

export function ShowVotesButtonSkeleton() {
  return (
    <ShowVotesButtonStyle disabled>
      <Skeleton>
        <Text size="1">Show Votes</Text>
      </Skeleton>
    </ShowVotesButtonStyle>
  );
}
