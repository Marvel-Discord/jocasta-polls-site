import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState } from "react";
import { renderHook, act } from "@testing-library/react";
import type { Poll } from "@/types/jocasta";
import { useVoting } from "@/hooks/useVoting";
import { DEBOUNCE_DELAY } from "@/components/polls/forms/choices/constants";

const { postVoteMock } = vi.hoisted(() => ({
  postVoteMock: vi.fn(),
}));

vi.mock("@/api/polls/votes", () => ({
  postVote: postVoteMock,
}));

function basePoll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 1,
    question: "Best hero?",
    published: true,
    active: true,
    guild_id: BigInt(1),
    choices: ["Iron Man", "Thor"],
    votes: [0, 0],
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

const trackMock = vi.fn();

function renderVoting(userVoteInitial?: number) {
  return renderHook(() => {
    const [userVote, setUserVote] = useState<number | undefined>(
      userVoteInitial
    );
    const [votes, setVotes] = useState<Poll["votes"]>([0, 0]);
    const { handleVote } = useVoting({
      poll: basePoll(),
      user: { id: "111" },
      userVote,
      setUserVote,
      votes,
      setVotes,
      editable: false,
    });
    return { handleVote, userVote, votes };
  });
}

describe("useVoting vote_cast analytics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    postVoteMock.mockReset();
    postVoteMock.mockResolvedValue(undefined);
    trackMock.mockReset();
    window.umami = { track: trackMock };
  });

  afterEach(() => {
    delete window.umami;
    vi.useRealTimers();
  });

  it("tracks vote_cast once a vote is cast", async () => {
    const { result } = renderVoting();

    await act(async () => {
      await result.current.handleVote(0);
    });

    expect(trackMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });

    expect(postVoteMock).toHaveBeenCalledWith(1, "111", 0);
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_cast");
  });

  it("does not track vote_cast when the vote is a deselect", async () => {
    const { result } = renderVoting(0);

    await act(async () => {
      await result.current.handleVote(0);
    });

    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });

    expect(postVoteMock).toHaveBeenCalledWith(1, "111", undefined);
    expect(trackMock).not.toHaveBeenCalled();
  });

  it("tracks a single vote_cast when the vote is switched before the debounce fires", async () => {
    const { result } = renderVoting();

    await act(async () => {
      await result.current.handleVote(0);
    });
    await act(async () => {
      await result.current.handleVote(1);
    });
    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });

    expect(postVoteMock).toHaveBeenCalledTimes(1);
    expect(postVoteMock).toHaveBeenCalledWith(1, "111", 1);
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_cast");
  });
});

describe("useVoting vote_change analytics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    postVoteMock.mockReset();
    postVoteMock.mockResolvedValue(undefined);
    trackMock.mockReset();
    window.umami = { track: trackMock };
  });

  afterEach(() => {
    delete window.umami;
    vi.useRealTimers();
  });

  it("tracks vote_change when the user switches from an existing vote", async () => {
    const { result } = renderVoting(0);

    await act(async () => {
      await result.current.handleVote(1);
    });

    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });

    expect(postVoteMock).toHaveBeenCalledWith(1, "111", 1);
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_change");
  });

  it("does not track any event when deselecting an existing vote", async () => {
    const { result } = renderVoting(0);

    await act(async () => {
      await result.current.handleVote(0);
    });

    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });

    expect(postVoteMock).toHaveBeenCalledWith(1, "111", undefined);
    expect(trackMock).not.toHaveBeenCalled();
  });

  it("tracks vote_cast for the first vote and vote_change for a later switch, one path at a time", async () => {
    const { result } = renderVoting();

    await act(async () => {
      await result.current.handleVote(0);
    });
    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_cast");

    await act(async () => {
      await result.current.handleVote(1);
    });
    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });
    expect(trackMock).toHaveBeenCalledTimes(2);
    expect(trackMock).toHaveBeenLastCalledWith("vote_change");
  });

  it("tracks a single vote_change when a switch from an existing vote is switched again before the debounce fires", async () => {
    const { result } = renderVoting(1);

    await act(async () => {
      await result.current.handleVote(0);
    });
    await act(async () => {
      await result.current.handleVote(1);
    });
    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_DELAY);
    });

    expect(postVoteMock).toHaveBeenCalledTimes(1);
    expect(postVoteMock).toHaveBeenCalledWith(1, "111", 1);
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_change");
  });
});
