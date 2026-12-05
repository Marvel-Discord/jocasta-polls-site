import React, { type Dispatch, type SetStateAction } from "react";
import { Text, Skeleton } from "@radix-ui/themes";
import { Eye, EyeClosed, Lock, LockOpen } from "lucide-react";
import type { Poll } from "@/types/jocasta";
import { ShowVotesButtonStyle } from "./styles";

interface ShowVotesButtonProps {
  editing?: boolean;
  poll: Poll;
  setShowVotes: Dispatch<SetStateAction<boolean>>;
  showVotes: boolean;
  onShowVotingChange?: (checked: boolean) => void;
}

export function ShowVotesButton({
  editing = false,
  poll,
  setShowVotes,
  showVotes,
  onShowVotingChange,
}: ShowVotesButtonProps) {
  const showVoting = poll?.show_voting;

  return (
    <ShowVotesButtonStyle
      onClick={() => {
        if (editing) {
          onShowVotingChange?.(!poll.show_voting);
          return;
        }
        setShowVotes((prev) => !prev);
      }}
      disabled={!showVoting && !editing}
    >
      {editing ? (
        showVoting ? (
          <>
            Hide Votes
            <Lock size="0.8rem" />
          </>
        ) : (
          <>
            Show Votes
            <LockOpen size="0.8rem" />
          </>
        )
      ) : showVotes ? (
        <>
          Hide Votes
          <Eye size="0.8rem" />
        </>
      ) : !showVoting ? (
        <>
          Votes are hidden
          <Lock size="0.8rem" />
        </>
      ) : (
        <>
          Show Votes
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
