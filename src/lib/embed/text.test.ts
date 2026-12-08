import { describe, it, expect } from "vitest";
import {
  normWs,
  ogDescriptionFromPoll,
  ogTitleFromQuestion,
  truncateUtf8,
} from "@/lib/embed/text";

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

describe("truncateUtf8", () => {
  it("returns short strings unchanged", () => {
    expect(truncateUtf8("spider", 70)).toBe("spider");
  });

  it("truncates ascii past the byte cap with an ellipsis", () => {
    const result = truncateUtf8("a".repeat(100), 70);
    expect(byteLength(result)).toBe(70);
    expect(result).toBe(`${"a".repeat(67)}…`);
  });

  it("never exceeds the byte cap for multibyte text", () => {
    const result = truncateUtf8("あ".repeat(50), 70);
    expect(byteLength(result)).toBeLessThanOrEqual(70);
    expect(result.endsWith("…")).toBe(true);
  });

  it("cuts on codepoint boundaries without splitting pairs", () => {
    const result = truncateUtf8("🔗".repeat(20), 10);
    expect([...result].every((char) => char.codePointAt(0) !== 0xfffd)).toBe(
      true
    );
    expect(byteLength(result)).toBeLessThanOrEqual(10);
  });

  it("trims trailing whitespace before appending the ellipsis", () => {
    expect(truncateUtf8(`${"a".repeat(65)}   bbbb`, 70)).toBe(
      `${"a".repeat(65)}…`
    );
  });

  it("returns an empty string when the cap cannot fit an ellipsis", () => {
    expect(truncateUtf8("abcdefgh", 2)).toBe("");
    expect(truncateUtf8("abcdefgh", 0)).toBe("");
  });
});

describe("normWs", () => {
  it("collapses all whitespace and trims", () => {
    expect(normWs("  multiple   \n lines \t of  text ")).toBe(
      "multiple lines of text"
    );
  });

  it("treats null and undefined as empty", () => {
    expect(normWs(null)).toBe("");
    expect(normWs(undefined)).toBe("");
  });
});

describe("ogTitleFromQuestion", () => {
  it("keeps a short question as-is", () => {
    expect(ogTitleFromQuestion("Who is the best Spider-Man?")).toBe(
      "Who is the best Spider-Man?"
    );
  });

  it("caps the title at 70 bytes", () => {
    const question = "q".repeat(120);
    const result = ogTitleFromQuestion(question);
    expect(byteLength(result)).toBeLessThanOrEqual(70);
    expect(result).toBe(`${"q".repeat(67)}…`);
  });

  it("joins at most three lines", () => {
    expect(ogTitleFromQuestion("one\ntwo\nthree\nfour")).toBe("one two three");
  });

  it("normalizes whitespace before capping", () => {
    expect(ogTitleFromQuestion("  who   wins?  ")).toBe("who wins?");
  });

  it("returns an empty string for a null question", () => {
    expect(ogTitleFromQuestion(null)).toBe("");
  });
});

describe("ogDescriptionFromPoll", () => {
  it("returns undefined for a null description", () => {
    expect(ogDescriptionFromPoll(null)).toBeUndefined();
  });

  it("returns undefined for an empty description", () => {
    expect(ogDescriptionFromPoll("   ")).toBeUndefined();
  });

  it("strips markdown and mentions", () => {
    expect(
      ogDescriptionFromPoll("**Bold** question from <@12345> about `votes`")
    ).toBe("Bold question from @user about votes");
  });

  it("caps the snippet at 350 bytes", () => {
    const description = "d".repeat(400);
    const result = ogDescriptionFromPoll(description);
    expect(result).toBeDefined();
    expect(byteLength(result ?? "")).toBeLessThanOrEqual(350);
    expect(result).toBe(`${"d".repeat(347)}…`);
  });
});
