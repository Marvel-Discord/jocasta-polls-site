import { describe, expect, it } from "vitest";
import {
  TAG_SORT_OPTIONS,
  availableSortOptions,
  hasTagStats,
  sortTagEntries,
} from "./tagSort";
import type { Tag } from "@/types/jocasta";

function tag(partial: Partial<Tag>): Tag {
  return {
    tag: 1,
    name: "tag",
    guild_id: BigInt("281648235557421056"),
    channel_id: BigInt("1109032560471842826"),
    crosspost_channels: [],
    crosspost_servers: [],
    current_num: null,
    colour: null,
    end_message: null,
    end_message_latest_ids: [],
    end_message_replace: false,
    end_message_role_ids: [],
    end_message_ping: false,
    end_message_self_assign: false,
    persistent: true,
    ...partial,
  };
}

const entries = [
  tag({ tag: 1, name: "Best of 2026", poll_count: 3, last_poll_at: "2024-02-15T12:00:00.000Z", updated_at: "2024-04-01T12:00:00.000Z" }),
  tag({ tag: 2, name: "comics", poll_count: 7, last_poll_at: null, updated_at: "2024-06-01T12:00:00.000Z" }),
  tag({ tag: 3, name: "Art of 2026", poll_count: 7, last_poll_at: "2030-06-01T12:00:00.000Z", updated_at: null }),
];

describe("sortTagEntries", () => {
  it("default returns the input order", () => {
    expect(sortTagEntries(entries, "default").map((t) => t.tag)).toEqual([1, 2, 3]);
  });

  it("sorts alphabetically asc and desc", () => {
    expect(sortTagEntries(entries, "name-asc").map((t) => t.name)).toEqual([
      "Art of 2026",
      "Best of 2026",
      "comics",
    ]);
    expect(sortTagEntries(entries, "name-desc").map((t) => t.name)).toEqual([
      "comics",
      "Best of 2026",
      "Art of 2026",
    ]);
  });

  it("sorts by poll count, ties broken by name asc", () => {
    expect(sortTagEntries(entries, "polls-desc").map((t) => t.tag)).toEqual([3, 2, 1]);
    expect(sortTagEntries(entries, "polls-asc").map((t) => t.tag)).toEqual([1, 3, 2]);
  });

  it("sorts by latest poll recency with nulls last in both directions", () => {
    expect(sortTagEntries(entries, "recent-poll-desc").map((t) => t.tag)).toEqual([3, 1, 2]);
    expect(sortTagEntries(entries, "recent-poll-asc").map((t) => t.tag)).toEqual([1, 3, 2]);
  });

  it("sorts by modification recency with nulls last in both directions", () => {
    expect(sortTagEntries(entries, "modified-desc").map((t) => t.tag)).toEqual([2, 1, 3]);
    expect(sortTagEntries(entries, "modified-asc").map((t) => t.tag)).toEqual([1, 2, 3]);
  });

  it("treats missing stat values as zero / null", () => {
    const bare = [tag({ tag: 4, name: "bare" }), tag({ tag: 5, name: "also bare" })];
    expect(sortTagEntries(bare, "polls-desc").map((t) => t.tag)).toEqual([5, 4]);
    expect(sortTagEntries(bare, "recent-poll-desc").map((t) => t.tag)).toEqual([4, 5]);
  });

  it("does not mutate the input array", () => {
    const copy = [...entries];
    sortTagEntries(entries, "name-asc");
    expect(entries.map((t) => t.tag)).toEqual(copy.map((t) => t.tag));
  });
});

describe("sort options", () => {
  it("hides stat options when stats are absent", () => {
    expect(availableSortOptions(false).map((o) => o.value)).toEqual([
      "default",
      "name-asc",
      "name-desc",
    ]);
    expect(availableSortOptions(true)).toHaveLength(TAG_SORT_OPTIONS.length);
  });

  it("detects stats presence", () => {
    expect(hasTagStats(entries)).toBe(true);
    expect(hasTagStats([tag({ tag: 9, name: "no stats" })])).toBe(false);
    expect(hasTagStats([])).toBe(false);
  });
});
