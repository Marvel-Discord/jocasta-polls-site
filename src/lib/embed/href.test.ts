import { describe, it, expect } from "vitest";
import { buildEmbedHref } from "@/lib/embed/href";
import { parseEmbedParams } from "@/lib/embed/params";
import type { EmbedTarget } from "@/lib/embed/params";

const BASE = "https://polls.marvelcord.com";

describe("buildEmbedHref", () => {
  it("builds the poll href", () => {
    expect(buildEmbedHref(BASE, { kind: "poll", pollId: 31372 })).toBe(
      `${BASE}/embed.json?poll=31372`
    );
  });

  it("normalizes trailing slashes on the base url", () => {
    expect(
      buildEmbedHref(`${BASE}/`, { kind: "poll", pollId: 31372 })
    ).toBe(`${BASE}/embed.json?poll=31372`);
    expect(
      buildEmbedHref(`${BASE}///`, { kind: "home" })
    ).toBe(`${BASE}/embed.json`);
  });

  it("builds the bare home href", () => {
    expect(buildEmbedHref(BASE, { kind: "home" })).toBe(`${BASE}/embed.json`);
  });

  it("omits the default order from a search href", () => {
    expect(
      buildEmbedHref(BASE, { kind: "search", search: "spider", order: "newest" })
    ).toBe(`${BASE}/embed.json?search=spider`);
  });

  it("includes tag and order on a search href", () => {
    expect(
      buildEmbedHref(BASE, {
        kind: "search",
        search: "spider",
        tag: 227,
        order: "most_votes",
      })
    ).toBe(`${BASE}/embed.json?search=spider&tag=227&order=most_votes`);
  });

  it("encodes search values", () => {
    const href = buildEmbedHref(BASE, {
      kind: "search",
      search: "bat man & co",
      order: "newest",
    });
    expect(href).toBe(`${BASE}/embed.json?search=bat+man+%26+co`);
  });

  it("builds a tag href without the default order", () => {
    expect(buildEmbedHref(BASE, { kind: "tag", tag: 227, order: "newest" })).toBe(
      `${BASE}/embed.json?tag=227`
    );
  });

  it("includes a non-default order on a tag href", () => {
    expect(
      buildEmbedHref(BASE, { kind: "tag", tag: 227, order: "oldest" })
    ).toBe(`${BASE}/embed.json?tag=227&order=oldest`);
  });

  it("round-trips every target through parseEmbedParams", () => {
    const targets: EmbedTarget[] = [
      { kind: "home" },
      { kind: "poll", pollId: 31372 },
      { kind: "search", search: "spider", order: "newest" },
      { kind: "search", search: "spider", tag: 227, order: "most_votes" },
      { kind: "search", search: "bat man & co", order: "oldest" },
      { kind: "search", search: "id: 31372", order: "least_votes" },
      { kind: "search", search: "🔥 ultimate", order: "newest" },
      { kind: "tag", tag: 227, order: "newest" },
      { kind: "tag", tag: 840, order: "least_votes" },
    ];
    for (const target of targets) {
      const href = buildEmbedHref(BASE, target);
      const reparsed = parseEmbedParams(new URL(href).searchParams);
      expect(reparsed).toEqual(target);
    }
  });
});
