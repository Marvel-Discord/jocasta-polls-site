import { describe, it, expect } from "vitest";
import {
  parseEmbedParams,
  toUrlSearchParams,
} from "@/lib/embed/params";

function params(query: string): URLSearchParams {
  return new URLSearchParams(query);
}

describe("parseEmbedParams", () => {
  it("returns home for empty params", () => {
    expect(parseEmbedParams(new URLSearchParams())).toEqual({ kind: "home" });
  });

  it("parses the app round-trip id form", () => {
    expect(parseEmbedParams(params("search=id: 31372&type=id"))).toEqual({
      kind: "poll",
      pollId: 31372,
    });
  });

  it("parses the bot id form", () => {
    expect(parseEmbedParams(params("type=id&search=31372"))).toEqual({
      kind: "poll",
      pollId: 31372,
    });
  });

  it("strips a case-insensitive unspaced id prefix", () => {
    expect(parseEmbedParams(params("type=id&search=ID:31372"))).toEqual({
      kind: "poll",
      pollId: 31372,
    });
  });

  it("prefers the poll target over tag and order params", () => {
    expect(
      parseEmbedParams(params("type=id&search=31372&tag=227&order=oldest"))
    ).toEqual({ kind: "poll", pollId: 31372 });
  });

  it("falls back to a text search when an id search is not numeric", () => {
    expect(parseEmbedParams(params("type=id&search=thor"))).toEqual({
      kind: "search",
      search: "thor",
      order: "newest",
    });
  });

  it("parses search with tag and order", () => {
    expect(
      parseEmbedParams(params("search=thor&tag=227&order=most_votes"))
    ).toEqual({
      kind: "search",
      search: "thor",
      tag: 227,
      order: "most_votes",
    });
  });

  it("parses a bare search with the newest order default", () => {
    expect(parseEmbedParams(params("search=spider"))).toEqual({
      kind: "search",
      search: "spider",
      order: "newest",
    });
  });

  it("keeps an id-prefixed search verbatim in search mode", () => {
    expect(parseEmbedParams(params("search=id: 31372"))).toEqual({
      kind: "search",
      search: "id: 31372",
      order: "newest",
    });
  });

  it("parses a bare tag target", () => {
    expect(parseEmbedParams(params("tag=227"))).toEqual({
      kind: "tag",
      tag: 227,
      order: "newest",
    });
  });

  it("parses tag order variants", () => {
    expect(parseEmbedParams(params("tag=227&order=oldest"))).toEqual({
      kind: "tag",
      tag: 227,
      order: "oldest",
    });
    expect(parseEmbedParams(params("tag=227&order=least_votes"))).toEqual({
      kind: "tag",
      tag: 227,
      order: "least_votes",
    });
  });

  it("drops an invalid tag from a search target", () => {
    expect(parseEmbedParams(params("search=thor&tag=notanumber"))).toEqual({
      kind: "search",
      search: "thor",
      order: "newest",
    });
  });

  it("falls back to home for junk params", () => {
    expect(parseEmbedParams(params("foo=bar&baz=qux"))).toEqual({
      kind: "home",
    });
  });

  it("ignores status and hasVoted params", () => {
    expect(
      parseEmbedParams(params("search=thor&status=unpublished&hasVoted=true"))
    ).toEqual({ kind: "search", search: "thor", order: "newest" });
  });

  it("falls back to newest for an invalid order", () => {
    expect(parseEmbedParams(params("search=thor&order=bogus"))).toEqual({
      kind: "search",
      search: "thor",
      order: "newest",
    });
  });

  it("excludes shuffle from the embed grammar", () => {
    expect(parseEmbedParams(params("search=thor&order=shuffle"))).toEqual({
      kind: "search",
      search: "thor",
      order: "newest",
    });
  });

  it("falls through an empty search to the tag target", () => {
    expect(parseEmbedParams(params("search=&tag=227"))).toEqual({
      kind: "tag",
      tag: 227,
      order: "newest",
    });
  });

  it("falls through a missing id search to the tag target", () => {
    expect(parseEmbedParams(params("type=id&tag=227"))).toEqual({
      kind: "tag",
      tag: 227,
      order: "newest",
    });
  });

  it("falls through an empty search to home", () => {
    expect(parseEmbedParams(params("search="))).toEqual({ kind: "home" });
  });

  it("parses the bare poll link param", () => {
    expect(parseEmbedParams(params("poll=31372"))).toEqual({
      kind: "poll",
      pollId: 31372,
    });
  });

  it("trims whitespace around the poll param", () => {
    expect(parseEmbedParams(params("poll=%2031372%20"))).toEqual({
      kind: "poll",
      pollId: 31372,
    });
  });

  it("prefers the poll param over the id-search form", () => {
    expect(
      parseEmbedParams(params("poll=5&type=id&search=31372&tag=227"))
    ).toEqual({ kind: "poll", pollId: 5 });
  });

  it("ignores a non-numeric poll param", () => {
    expect(parseEmbedParams(params("poll=abc&search=spider"))).toEqual({
      kind: "search",
      search: "spider",
      order: "newest",
    });
    expect(parseEmbedParams(params("poll=3.5"))).toEqual({ kind: "home" });
  });
});

describe("toUrlSearchParams", () => {
  it("maps plain string values", () => {
    const searchParams = toUrlSearchParams({
      search: "spider",
      order: "oldest",
    });
    expect(searchParams.get("search")).toBe("spider");
    expect(searchParams.get("order")).toBe("oldest");
  });

  it("skips undefined values", () => {
    const searchParams = toUrlSearchParams({ search: undefined });
    expect(searchParams.get("search")).toBeNull();
  });

  it("appends every entry of array values like repeated keys", () => {
    const searchParams = toUrlSearchParams({ search: ["first", "second"] });
    expect(searchParams.getAll("search")).toEqual(["first", "second"]);
    expect(searchParams.get("search")).toBe("first");
  });

  it("feeds parseEmbedParams from a Next searchParams record", () => {
    expect(
      parseEmbedParams(
        toUrlSearchParams({ type: "id", search: "id: 31372" })
      )
    ).toEqual({ kind: "poll", pollId: 31372 });
    expect(
      parseEmbedParams(toUrlSearchParams({ search: "spider", tag: "227" }))
    ).toEqual({ kind: "search", search: "spider", tag: 227, order: "newest" });
    expect(parseEmbedParams(toUrlSearchParams({}))).toEqual({ kind: "home" });
  });
});
