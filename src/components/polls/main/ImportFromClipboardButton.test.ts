import { describe, it, expect } from "vitest";
import config from "@/app/config/config";
import { parsePollsFromClipboard } from "@/components/polls/main/ImportFromClipboardButton";

function baseItem(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    question: "Best hero?",
    guild_id: Number(config.guildId),
    choices: ["Iron Man", "Thor"],
    tag: 5,
    ...overrides,
  };
}

function parseItems(items: unknown[]) {
  return parsePollsFromClipboard(JSON.stringify(items));
}

describe("parsePollsFromClipboard time alias", () => {
  it("time-only item parses time into start_time as a Date of the same instant (string ISO form)", () => {
    const { polls, errors } = parseItems([
      baseItem({ time: "2026-08-01T12:00:00Z" }),
    ]);
    expect(errors).toEqual([]);
    expect(polls).toHaveLength(1);
    expect(polls[0].start_time).toBeInstanceOf(Date);
    expect(polls[0].start_time?.getTime()).toBe(
      Date.parse("2026-08-01T12:00:00Z"),
    );
  });

  it("time-only item parses time into start_time as a Date of the same instant (epoch number form)", () => {
    const epoch = Date.parse("2026-08-01T12:00:00Z");
    const { polls, errors } = parseItems([baseItem({ time: epoch })]);
    expect(errors).toEqual([]);
    expect(polls).toHaveLength(1);
    expect(polls[0].start_time).toBeInstanceOf(Date);
    expect(polls[0].start_time?.getTime()).toBe(epoch);
  });

  it("both start_time and time present: start_time wins", () => {
    const { polls, errors } = parseItems([
      baseItem({
        start_time: "2026-08-02T12:00:00Z",
        time: "2026-08-01T12:00:00Z",
      }),
    ]);
    expect(errors).toEqual([]);
    expect(polls[0].start_time?.getTime()).toBe(
      Date.parse("2026-08-02T12:00:00Z"),
    );
  });

  it("invalid start_time with valid time: error names start_time, no silent fallback to time", () => {
    const { polls, errors } = parseItems([
      baseItem({
        start_time: "not-a-date",
        time: "2026-08-01T12:00:00Z",
      }),
    ]);
    expect(errors).toEqual(["item 1: invalid start_time"]);
    expect(polls[0].start_time).toBeUndefined();
  });

  it("neither start_time nor time: start_time is undefined with no error", () => {
    const { polls, errors } = parseItems([baseItem()]);
    expect(errors).toEqual([]);
    expect(polls[0].start_time).toBeUndefined();
  });

  it("foreign guild_id blocks the item entirely with an error", () => {
    const { polls, errors } = parseItems([
      baseItem({ guild_id: "999999999999999999" }),
    ]);
    expect(errors).toEqual([
      "item 1: guild_id 999999999999999999 does not match this guild",
    ]);
    expect(polls).toEqual([]);
  });

  it("a foreign-guild item does not block its siblings", () => {
    const { polls, errors } = parseItems([
      baseItem({ guild_id: "999999999999999999" }),
      baseItem({ question: "Sibling" }),
    ]);
    expect(errors).toEqual([
      "item 1: guild_id 999999999999999999 does not match this guild",
    ]);
    expect(polls).toHaveLength(1);
    expect(polls[0].question).toBe("Sibling");
  });

  it("this guild's id passes through unchanged", () => {
    const { polls, errors } = parseItems([
      baseItem({ guild_id: Number(config.guildId) }),
    ]);
    expect(errors).toEqual([]);
    expect(polls[0].guild_id).toBe(BigInt(config.guildId));
  });
});

describe("parsePollsFromClipboard show_* booleans", () => {
  it("show_voting: false is honored (not treated as absent)", () => {
    const { polls, errors } = parseItems([baseItem({ show_voting: false })]);
    expect(errors).toEqual([]);
    expect(polls[0].show_voting).toBe(false);
  });

  it("show_voting: true is honored", () => {
    const { polls, errors } = parseItems([baseItem({ show_voting: true })]);
    expect(errors).toEqual([]);
    expect(polls[0].show_voting).toBe(true);
  });

  it("show_question and show_options booleans are honored alongside show_voting", () => {
    const { polls, errors } = parseItems([
      baseItem({ show_question: false, show_options: true, show_voting: false }),
    ]);
    expect(errors).toEqual([]);
    expect(polls[0].show_question).toBe(false);
    expect(polls[0].show_options).toBe(true);
    expect(polls[0].show_voting).toBe(false);
  });

  it("absent show_* keys parse as undefined so emptyPoll defaults apply", () => {
    const { polls, errors } = parseItems([baseItem()]);
    expect(errors).toEqual([]);
    expect(polls[0].show_question).toBeUndefined();
    expect(polls[0].show_options).toBeUndefined();
    expect(polls[0].show_voting).toBeUndefined();
  });

  it("non-boolean show_voting (string) collects a field error and the value is dropped", () => {
    const { polls, errors } = parseItems([baseItem({ show_voting: "false" })]);
    expect(errors).toEqual(["item 1: invalid show_voting"]);
    expect(polls).toHaveLength(1);
    expect(polls[0].show_voting).toBeUndefined();
  });

  it("non-boolean show_voting (number) collects a field error and the value is dropped", () => {
    const { polls, errors } = parseItems([baseItem({ show_voting: 0 })]);
    expect(errors).toEqual(["item 1: invalid show_voting"]);
    expect(polls).toHaveLength(1);
    expect(polls[0].show_voting).toBeUndefined();
  });

  it("non-boolean show_question collects a field error naming the field", () => {
    const { polls, errors } = parseItems([baseItem({ show_question: 1 })]);
    expect(errors).toEqual(["item 1: invalid show_question"]);
    expect(polls[0].show_question).toBeUndefined();
  });
});
