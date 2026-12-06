import { describe, expect, it } from "vitest";
import {
  homeContentKey,
  pollContentKey,
  searchContentKey,
  tagContentKey,
  versionedUrl,
  type PollContentSource,
} from "@/lib/embed/version";

function contentPoll(
  overrides: Partial<PollContentSource> = {}
): PollContentSource {
  return {
    id: 31372,
    question: "Which 2026 ongoing comic debut was your favourite?",
    image: null,
    show_question: true,
    end_time: null,
    tag_data: { name: "Spider-Man", colour: 0x2b6cb0 },
    ...overrides,
  };
}

describe("pollContentKey", () => {
  it("is deterministic for identical input", () => {
    expect(pollContentKey(contentPoll())).toBe(pollContentKey(contentPoll()));
  });

  it("emits 16 lowercase hex chars", () => {
    expect(pollContentKey(contentPoll())).toMatch(/^[0-9a-f]{16}$/);
  });

  it("ignores vote total changes", () => {
    const base = contentPoll();
    const withVotes: PollContentSource & { votes: number[] } = {
      ...base,
      votes: [31, 7, 2],
    };
    expect(pollContentKey(withVotes)).toBe(pollContentKey(base));
  });

  it("changes when the question changes", () => {
    expect(
      pollContentKey(contentPoll({ question: "Best X-Men run of the decade?" }))
    ).not.toBe(pollContentKey(contentPoll()));
  });

  it("changes when the image url changes", () => {
    expect(
      pollContentKey(contentPoll({ image: "https://img.test/art.jpg" }))
    ).not.toBe(pollContentKey(contentPoll()));
  });

  it("changes when the tag name changes", () => {
    expect(
      pollContentKey(
        contentPoll({ tag_data: { name: "Thor", colour: 0x2b6cb0 } })
      )
    ).not.toBe(pollContentKey(contentPoll()));
  });

  it("changes when the tag colour changes", () => {
    expect(
      pollContentKey(contentPoll({ tag_data: { name: "Spider-Man", colour: 0x123456 } }))
    ).not.toBe(pollContentKey(contentPoll()));
  });

  it("changes when show_question flips", () => {
    expect(
      pollContentKey(contentPoll({ show_question: false }))
    ).not.toBe(pollContentKey(contentPoll()));
  });

  it("changes when end_time changes", () => {
    expect(
      pollContentKey(contentPoll({ end_time: "2027-03-01T00:00:00.000Z" }))
    ).not.toBe(pollContentKey(contentPoll()));
  });

  it("changes when tag_data is absent", () => {
    expect(pollContentKey(contentPoll({ tag_data: null }))).not.toBe(
      pollContentKey(contentPoll())
    );
  });
});

describe("searchContentKey", () => {
  const polls = [contentPoll(), contentPoll({ id: 31000 })];

  it("is deterministic for identical input", () => {
    expect(searchContentKey({ search: "thor", order: "newest" }, polls)).toBe(
      searchContentKey({ search: "thor", order: "newest" }, polls)
    );
  });

  it("changes when the search text changes", () => {
    expect(
      searchContentKey({ search: "loki", order: "newest" }, polls)
    ).not.toBe(searchContentKey({ search: "thor", order: "newest" }, polls));
  });

  it("changes when the tag filter changes", () => {
    expect(
      searchContentKey({ search: "thor", tag: 227, order: "newest" }, polls)
    ).not.toBe(searchContentKey({ search: "thor", order: "newest" }, polls));
  });

  it("changes when the order changes", () => {
    expect(
      searchContentKey({ search: "thor", order: "most_votes" }, polls)
    ).not.toBe(searchContentKey({ search: "thor", order: "newest" }, polls));
  });

  it("changes when the entry order changes", () => {
    expect(
      searchContentKey({ search: "thor", order: "newest" }, [...polls].reverse())
    ).not.toBe(searchContentKey({ search: "thor", order: "newest" }, polls));
  });

  it("changes when a new poll is appended to the entries", () => {
    expect(
      searchContentKey(
        { search: "thor", order: "newest" },
        [...polls, contentPoll({ id: 999 })]
      )
    ).not.toBe(searchContentKey({ search: "thor", order: "newest" }, polls));
  });
});

describe("tagContentKey", () => {
  const polls = [contentPoll(), contentPoll({ id: 31000 })];

  it("is deterministic for identical input", () => {
    expect(tagContentKey({ tag: 227, order: "newest" }, polls)).toBe(
      tagContentKey({ tag: 227, order: "newest" }, polls)
    );
  });

  it("changes when the tag changes", () => {
    expect(tagContentKey({ tag: 840, order: "newest" }, polls)).not.toBe(
      tagContentKey({ tag: 227, order: "newest" }, polls)
    );
  });

  it("changes when the order changes", () => {
    expect(tagContentKey({ tag: 227, order: "oldest" }, polls)).not.toBe(
      tagContentKey({ tag: 227, order: "newest" }, polls)
    );
  });

  it("changes when a new poll is appended to the entries", () => {
    expect(
      tagContentKey({ tag: 227, order: "newest" }, [
        ...polls,
        contentPoll({ id: 999 }),
      ])
    ).not.toBe(tagContentKey({ tag: 227, order: "newest" }, polls));
  });
});

describe("homeContentKey", () => {
  const polls = [contentPoll(), contentPoll({ id: 31000 })];

  it("is deterministic for identical input", () => {
    expect(homeContentKey(polls)).toBe(homeContentKey(polls));
  });

  it("changes when a new poll is prepended to the list", () => {
    expect(
      homeContentKey([contentPoll({ id: 999 }), ...polls])
    ).not.toBe(homeContentKey(polls));
  });

  it("changes when a listed poll's question changes", () => {
    expect(
      homeContentKey([contentPoll({ question: "Different question?" }), polls[1]])
    ).not.toBe(homeContentKey(polls));
  });
});

describe("versionedUrl", () => {
  it("appends ?v= when the url has no query params", () => {
    expect(versionedUrl("https://api.test/og/poll/31372.png", "abc123def4567890")).toBe(
      "https://api.test/og/poll/31372.png?v=abc123def4567890"
    );
  });

  it("appends &v= when the url already has query params", () => {
    expect(
      versionedUrl(
        "https://api.test/og/search.png?search=thor&order=newest",
        "abc123def4567890"
      )
    ).toBe("https://api.test/og/search.png?search=thor&order=newest&v=abc123def4567890");
  });

  it("returns the url unchanged when no key is provided", () => {
    expect(versionedUrl("https://api.test/og/home.png", null)).toBe(
      "https://api.test/og/home.png"
    );
  });
});
