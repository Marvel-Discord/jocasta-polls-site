import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPollVotes } from "@/api/polls/votes";
import { axiosPollsInstance } from "@/api/axios";

vi.mock("@/api/axios", () => ({
  axiosPollsInstance: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedGet = vi.mocked(axiosPollsInstance.get);

describe("getPollVotes", () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it("requests /polls/:pollId/votes and returns the tallies", async () => {
    mockedGet.mockResolvedValueOnce({
      data: [
        { choice: 0, votes: 2 },
        { choice: 1, votes: 1 },
      ],
    });

    await expect(getPollVotes(31372)).resolves.toEqual([
      { choice: 0, votes: 2 },
      { choice: 1, votes: 1 },
    ]);
    expect(mockedGet).toHaveBeenCalledWith("/polls/31372/votes");
  });

  it("rethrows request errors so callers can degrade", async () => {
    mockedGet.mockRejectedValueOnce(new Error("403"));
    await expect(getPollVotes(31372)).rejects.toThrow("403");
  });
});
