import { describe, it, expect } from "vitest";
import { FilterState } from "@/types/states";
import {
  filterStateToStatus,
  parseFilterStatusParam,
} from "@/utils/polls/filterStatus";

describe("filterStateToStatus", () => {
  it("maps every FilterState to its status param value", () => {
    expect(filterStateToStatus(FilterState.ALL)).toBe("all");
    expect(filterStateToStatus(FilterState.HAS_VOTED)).toBe("voted");
    expect(filterStateToStatus(FilterState.NOT_VOTED)).toBe("unvoted");
    expect(filterStateToStatus(FilterState.PUBLISHED)).toBe("published");
    expect(filterStateToStatus(FilterState.UNPUBLISHED)).toBe("unpublished");
  });

  it("round-trips every FilterState through its status value", () => {
    const states = [
      FilterState.ALL,
      FilterState.HAS_VOTED,
      FilterState.NOT_VOTED,
      FilterState.PUBLISHED,
      FilterState.UNPUBLISHED,
    ];

    for (const state of states) {
      expect(parseFilterStatusParam(filterStateToStatus(state), null)).toBe(
        state
      );
    }
  });
});

describe("parseFilterStatusParam", () => {
  it("parses each status value", () => {
    expect(parseFilterStatusParam("all", null)).toBe(FilterState.ALL);
    expect(parseFilterStatusParam("voted", null)).toBe(FilterState.HAS_VOTED);
    expect(parseFilterStatusParam("unvoted", null)).toBe(FilterState.NOT_VOTED);
    expect(parseFilterStatusParam("published", null)).toBe(FilterState.PUBLISHED);
    expect(parseFilterStatusParam("unpublished", null)).toBe(
      FilterState.UNPUBLISHED
    );
  });

  it("maps legacy hasVoted=true to voted", () => {
    expect(parseFilterStatusParam(null, "true")).toBe(FilterState.HAS_VOTED);
  });

  it("maps legacy hasVoted=false to unvoted", () => {
    expect(parseFilterStatusParam(null, "false")).toBe(FilterState.NOT_VOTED);
  });

  it("status takes precedence over legacy hasVoted", () => {
    expect(parseFilterStatusParam("unvoted", "true")).toBe(
      FilterState.NOT_VOTED
    );
    expect(parseFilterStatusParam("voted", "false")).toBe(FilterState.HAS_VOTED);
    expect(parseFilterStatusParam("unpublished", "true")).toBe(
      FilterState.UNPUBLISHED
    );
  });

  it("returns ALL for an invalid status value", () => {
    expect(parseFilterStatusParam("garbage", null)).toBe(FilterState.ALL);
    expect(parseFilterStatusParam("", null)).toBe(FilterState.ALL);
  });

  it("returns ALL when both params are absent", () => {
    expect(parseFilterStatusParam(null, null)).toBe(FilterState.ALL);
  });

  it("returns ALL for an invalid legacy hasVoted value", () => {
    expect(parseFilterStatusParam(null, "yes")).toBe(FilterState.ALL);
  });
});
