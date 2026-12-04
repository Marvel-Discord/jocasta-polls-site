import type { Vote } from "@/types/jocasta";
import type { AxiosResponse } from "axios";
import { axiosPollsInstance } from "../axios";
import { createLogger } from "@/utils/logger";

const logger = createLogger("api/votes");

/**
 * Wire shape of GET /polls/:pollId/votes: grouped tallies per choice.
 */
export interface PollVoteTally {
  choice: number;
  votes: number;
}

export const getPollVotes = async (
  pollId: number
): Promise<PollVoteTally[]> => {
  try {
    const response: AxiosResponse<PollVoteTally[] | null> =
      await axiosPollsInstance.get(`/polls/${pollId}/votes`);
    return response.data ?? [];
  } catch (error) {
    logger.error("Error fetching poll votes:", error);
    throw error;
  }
};

export const getUserVotes = async (userId: string): Promise<Vote[]> => {
  try {
    const response: AxiosResponse<Vote[]> = await axiosPollsInstance.get(
      `/polls/votes/${userId}`
    );
    return response.data;
  } catch (error) {
    logger.error("Error fetching user votes:", error);
    throw error;
  }
};

export const postVote = async (
  pollId: number,
  userId: string,
  choiceId?: number
): Promise<{ message: string }> => {
  try {
    const response = await axiosPollsInstance.post(
      `/polls/${pollId}/vote`,
      { choice: choiceId ?? null, userId }
    );
    return response.data;
  } catch (error) {
    logger.error("Error submitting vote:", error);
    throw error;
  }
};
