import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AxiosResponse } from "axios";
import type { Poll } from "@/types/jocasta";
import { toCreatePayload, toUpdatePayload, getPollById } from "@/api/polls/polls";
import { axiosPollsInstance } from "@/api/axios";

vi.mock("@/api/axios", () => ({
  axiosPollsInstance: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedGet = vi.mocked(axiosPollsInstance.get);

const okPollResponse = (poll: Poll): AxiosResponse<Poll> =>
  ({ data: poll } as unknown as AxiosResponse<Poll>);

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

describe("toUpdatePayload", () => {
  it("serializes a Date start_time to an ISO string", () => {
    expect(toUpdatePayload(basePoll()).start_time).toBe(
      "2026-08-01T12:00:00.000Z"
    );
  });

  it("serializes a Date end_time to an ISO string", () => {
    const poll = basePoll({
      end_time: new Date("2026-08-02T12:00:00Z"),
    });
    expect(toUpdatePayload(poll).end_time).toBe("2026-08-02T12:00:00.000Z");
  });

  it("omits a null end_time when no original is provided (safer default)", () => {
    expect(toUpdatePayload(basePoll())).not.toHaveProperty("end_time");
  });

  it("passes an ISO string end_time through unchanged", () => {
    const poll = basePoll({
      end_time: "2026-08-02T12:00:00Z" as unknown as Date,
    });
    expect(toUpdatePayload(poll).end_time).toBe("2026-08-02T12:00:00Z");
  });

  it("omits end_time when the original poll's end_time was also null", () => {
    const poll = basePoll();
    const original = basePoll();
    expect(toUpdatePayload(poll, original)).not.toHaveProperty("end_time");
  });

  it("sends null (clearing) when the original had an end_time", () => {
    const poll = basePoll();
    const original = basePoll({
      end_time: new Date("2026-08-02T12:00:00Z"),
    });
    expect(toUpdatePayload(poll, original).end_time).toBeNull();
  });

  it("sends the draft end_time when the original was null", () => {
    const poll = basePoll({
      end_time: new Date("2026-08-03T12:00:00Z"),
    });
    const original = basePoll();
    expect(toUpdatePayload(poll, original).end_time).toBe(
      "2026-08-03T12:00:00.000Z"
    );
  });

  it("treats an ISO-string original end_time as set (API runtime shape)", () => {
    const poll = basePoll();
    const original = basePoll({
      end_time: "2026-08-02T12:00:00Z" as unknown as Date,
    });
    expect(toUpdatePayload(poll, original).end_time).toBeNull();
  });
});

describe("toCreatePayload", () => {
  it("serializes Date start_time and end_time to ISO strings", () => {
    const poll = basePoll({
      end_time: new Date("2026-08-02T12:00:00Z"),
    });
    const { start_time, end_time, ...rest } = toCreatePayload(poll);
    expect(start_time).toBe("2026-08-01T12:00:00.000Z");
    expect(end_time).toBe("2026-08-02T12:00:00.000Z");
    expect(rest).not.toHaveProperty("id");
  });

  it("passes a null end_time through as null", () => {
    expect(toCreatePayload(basePoll()).end_time).toBeNull();
  });
});

describe("getPollById", () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it('requests /polls/31372 when given "id: 31372"', async () => {
    mockedGet.mockResolvedValueOnce(okPollResponse(basePoll({ id: 31372 })));
    await getPollById("id: 31372");
    expect(mockedGet).toHaveBeenCalledWith("/polls/31372");
  });

  it('requests /polls/31372 when given "31372"', async () => {
    mockedGet.mockResolvedValueOnce(okPollResponse(basePoll({ id: 31372 })));
    await getPollById("31372");
    expect(mockedGet).toHaveBeenCalledWith("/polls/31372");
  });

  it("throws before any request for prefixed non-integer input", async () => {
    await expect(getPollById("id: 31372a")).rejects.toThrow(/invalid poll id/i);
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it("throws before any request for unprefixed non-numeric input", async () => {
    await expect(getPollById("thor")).rejects.toThrow(/invalid poll id/i);
    expect(mockedGet).not.toHaveBeenCalled();
  });
});
