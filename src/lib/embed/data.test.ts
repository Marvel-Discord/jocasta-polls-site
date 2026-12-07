import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EmbedTarget } from "@/lib/embed/params";
import {
  homeContentKey,
  pollContentKey,
  searchContentKey,
  tagContentKey,
} from "@/lib/embed/version";

const INTERNAL_API_BASE = "http://internal-api.test/api/v1";
const PUBLIC_API_BASE = "https://public-api.test/api/v1";
const SITE_BASE = "https://polls-site.test";
const GUILD_ID = "281648235557421056";
const RED_ACCENT = 0xea2328;
const LIST_QUERY_PREFIX = `guildId=${GUILD_ID}&published=true`;

interface ApiTagDataJson {
  tag: number;
  name: string | null;
  channel_id: string | null;
  colour: number | null;
}

interface ApiPollJson {
  id: number;
  question: string;
  choices: string[];
  guild_id: string;
  message_id: string | null;
  tag: number;
  image: string | null;
  description: string | null;
  show_question: boolean;
  start_time: string | null;
  end_time: string | null;
  tag_data: ApiTagDataJson | null;
}

interface ApiListJson {
  data: ApiPollJson[];
  meta: { total: number };
}

type DataModule = typeof import("@/lib/embed/data");

const fetchMock = vi.fn<typeof fetch>();

interface ModuleEnv {
  internalApiBase?: string;
  publicApiBase?: string;
}

async function loadDataModule(env: ModuleEnv = {}): Promise<DataModule> {
  vi.resetModules();
  vi.stubEnv(
    "POLLS_API_INTERNAL_URL",
    env.internalApiBase ?? INTERNAL_API_BASE
  );
  vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", env.publicApiBase ?? PUBLIC_API_BASE);
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", SITE_BASE);
  vi.stubEnv("NEXT_PUBLIC_GUILD_ID", GUILD_ID);
  return import("@/lib/embed/data");
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function pastIso(): string {
  return new Date(Date.now() - 86_400_000).toISOString();
}

function futureIso(): string {
  return new Date(Date.now() + 86_400_000).toISOString();
}

function apiPoll(overrides: Partial<ApiPollJson> = {}): ApiPollJson {
  return {
    id: 31372,
    question: "Which 2026 ongoing comic debut was your favourite?",
    choices: ["Debut A", "Debut B"],
    guild_id: GUILD_ID,
    message_id: "1579007975920504963",
    tag: 227,
    image: null,
    description: "Vote on Marvel Discord polls",
    show_question: true,
    start_time: pastIso(),
    end_time: null,
    tag_data: {
      tag: 227,
      name: "Spider-Man",
      channel_id: "405892149075378199",
      colour: 0x2b6cb0,
    },
    ...overrides,
  };
}

function apiList(polls: ApiPollJson[], total = polls.length): ApiListJson {
  return { data: polls, meta: { total } };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("resolvePollEmbed", () => {
  it("resolves a published poll (past start_time) into poll embed data", async () => {
    const data = await loadDataModule();
    const poll = apiPoll();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, poll));

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    if (!resolved.ok) throw new Error("expected an ok resolution");
    expect(resolved.poll).toEqual(poll);
    expect(resolved.data.kind).toBe("poll");
    expect(resolved.data.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(poll)}`
    );
    expect(resolved.data.accentColor).toBe(0x2b6cb0);
    expect(resolved.data.og).toMatchObject({
      title: "Which 2026 ongoing comic debut was your favourite?",
      description: "Vote on Marvel Discord polls",
      imageUrl: `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(poll)}`,
      themeColor: "#2b6cb0",
    });
    expect(resolved.data.buttons).toStrictEqual([
      {
        label: "View in browser",
        url: `${SITE_BASE}/?type=id&search=31372`,
        emoji: { name: "🔗" },
      },
      {
        label: "Discuss in Discord",
        url: `https://discord.com/channels/${GUILD_ID}/405892149075378199/1579007975920504963`,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `${INTERNAL_API_BASE}/polls/31372`,
      expect.objectContaining({
        headers: { Accept: "application/json" },
        cache: "no-store",
      })
    );
  });

  it("reports not_found when the API responds 404", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(404, { message: "Poll not found" })
    );

    const resolved = await data.resolvePollEmbed(424242);

    expect(resolved).toStrictEqual({ ok: false, kind: "not_found" });
  });

  it("reports upstream when the API responds 5xx", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(503, { message: "service unavailable" })
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved).toStrictEqual({ ok: false, kind: "upstream" });
  });

  it("reports upstream when the fetch errors (network or timeout)", async () => {
    const data = await loadDataModule();
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved).toStrictEqual({ ok: false, kind: "upstream" });
  });

  it("reports upstream when a 2xx response carries invalid JSON", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      new Response("<html>not json</html>", { status: 200 })
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved).toStrictEqual({ ok: false, kind: "upstream" });
  });

  it("treats a draft poll (null start_time) as not found", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiPoll({ start_time: null }))
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved).toStrictEqual({ ok: false, kind: "not_found" });
  });

  it("treats a scheduled poll (future start_time) as not found", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiPoll({ start_time: futureIso() }))
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved).toStrictEqual({ ok: false, kind: "not_found" });
  });

  it("derives endUnix from end_time", async () => {
    const data = await loadDataModule();
    const end = "2027-03-01T00:00:00.000Z";
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiPoll({ end_time: end })));

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    if (!resolved.ok) throw new Error("expected an ok resolution");
    expect(resolved.data.endUnix).toBe(Math.floor(Date.parse(end) / 1000));
  });

  it("omits the discuss button when the poll has no message_id", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiPoll({ message_id: null }))
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    if (!resolved.ok) throw new Error("expected an ok resolution");
    expect(resolved.data.buttons).toStrictEqual([
      {
        label: "View in browser",
        url: `${SITE_BASE}/?type=id&search=31372`,
        emoji: { name: "🔗" },
      },
    ]);
  });

  it("omits the discuss button when the tag has no channel_id", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        200,
        apiPoll({
          tag_data: { tag: 227, name: "Spider-Man", channel_id: null, colour: 0x2b6cb0 },
        })
      )
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    if (!resolved.ok) throw new Error("expected an ok resolution");
    expect(resolved.data.buttons).toStrictEqual([
      {
        label: "View in browser",
        url: `${SITE_BASE}/?type=id&search=31372`,
        emoji: { name: "🔗" },
      },
    ]);
  });

  it("uses the red accent when tag_data is missing", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiPoll({ tag_data: null }))
    );

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    if (!resolved.ok) throw new Error("expected an ok resolution");
    expect(resolved.data.accentColor).toBe(RED_ACCENT);
    expect(resolved.data.og.themeColor).toBe("#ea2328");
  });
});

describe("resolveEmbedData poll fallbacks (embed.json route semantics)", () => {
  it("serves the home payload when the poll is not found (404)", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(404, { message: "Poll not found" })
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ id: 31000 })]))
    );

    const payload = await data.resolveEmbedData({ kind: "poll", pollId: 999 });

    expect(payload.kind).toBe("home");
    expect(payload.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/home.webp?v=${homeContentKey([apiPoll({ id: 31000 })])}`
    );
    expect(payload.og.imageUrl).toBe(
      `${PUBLIC_API_BASE}/og/home.webp?v=${homeContentKey([apiPoll({ id: 31000 })])}`
    );
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
      { label: "View latest poll", url: `${SITE_BASE}/?type=id&search=31000` },
    ]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${INTERNAL_API_BASE}/polls?${LIST_QUERY_PREFIX}&order=time&orderDir=desc&limit=6&page=1`,
      expect.anything()
    );
  });

  it("serves the home payload when the poll fetch fails upstream (5xx)", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(503, {}));
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ id: 31000 })]))
    );

    const payload = await data.resolveEmbedData({ kind: "poll", pollId: 31372 });

    expect(payload.kind).toBe("home");
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
      { label: "View latest poll", url: `${SITE_BASE}/?type=id&search=31000` },
    ]);
  });

  it("serves the brand payload when both the poll fetch and the list fetch fail", async () => {
    const data = await loadDataModule();
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));

    const payload = await data.resolveEmbedData({ kind: "poll", pollId: 31372 });

    expect(payload.kind).toBe("home");
    expect(payload.title).toBe("Marvel Discord Polls");
    expect(payload.pngUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
    expect(payload.og.imageUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
    ]);
  });

  it("serves the brand payload for the home target when the list endpoint fails", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(502, {}));

    const payload = await data.resolveEmbedData({ kind: "home" });

    expect(payload.kind).toBe("home");
    expect(payload.pngUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
    ]);
  });

  it("serves the brand payload when the published list is empty", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiList([])));

    const payload = await data.resolveEmbedData({ kind: "home" });

    expect(payload.kind).toBe("home");
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
    ]);
  });

  it("serves versioned home metadata built from the newest list", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ id: 31000 })]))
    );

    const payload = await data.resolveEmbedMetadata({ kind: "home" });

    expect(payload.kind).toBe("home");
    expect(payload.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/home.webp?v=${homeContentKey([apiPoll({ id: 31000 })])}`
    );
    expect(payload.og.imageUrl).toBe(
      `${PUBLIC_API_BASE}/og/home.webp?v=${homeContentKey([apiPoll({ id: 31000 })])}`
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("serves unversioned brand metadata for the home target when the list fails", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(503, {}));

    const payload = await data.resolveEmbedMetadata({ kind: "home" });

    expect(payload.kind).toBe("home");
    expect(payload.pngUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
    expect(payload.og.imageUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
  });
});

describe("search and tag resolution", () => {
  it("resolves a search hit into search embed data", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiList([apiPoll()], 48)));

    const payload = await data.resolveEmbedData({
      kind: "search",
      search: "thor",
      order: "newest",
    });

    expect(payload.kind).toBe("search");
    expect(payload.title).toBe("Polls matching “thor”");
    expect(payload.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/search.webp?search=thor&order=newest&v=${searchContentKey({ search: "thor", order: "newest" }, [apiPoll()])}`
    );
    expect(payload.og.imageUrl).toBe(
      `${PUBLIC_API_BASE}/og/search.webp?search=thor&order=newest&v=${searchContentKey({ search: "thor", order: "newest" }, [apiPoll()])}`
    );
    expect(payload.og.description).toBe("48 polls matching “thor”");
    expect(payload.buttons).toStrictEqual([
      { label: "View all 48 results", url: `${SITE_BASE}/?search=thor` },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `${INTERNAL_API_BASE}/polls?${LIST_QUERY_PREFIX}&order=time&orderDir=desc&limit=5&page=1&search=thor`,
      expect.anything()
    );
  });

  it("resolves a tagged search using tag info embedded in the list rows", async () => {
    const data = await loadDataModule();
    const poll = apiPoll({
      tag: 227,
      tag_data: {
        tag: 227,
        name: "Thor",
        channel_id: "405892149075378199",
        colour: 0x123456,
      },
    });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiList([poll], 12)));

    const payload = await data.resolveEmbedData({
      kind: "search",
      search: "thor",
      tag: 227,
      order: "most_votes",
    });

    expect(payload.kind).toBe("search");
    expect(payload.accentColor).toBe(0x123456);
    expect(payload.og.themeColor).toBe("#123456");
    expect(payload.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/search.webp?search=thor&tag=227&order=most_votes&v=${searchContentKey({ search: "thor", tag: 227, order: "most_votes" }, [poll])}`
    );
    expect(payload.og.description).toBe("12 Thor polls matching “thor”");
    expect(payload.buttons).toStrictEqual([
      {
        label: "View all 12 results",
        url: `${SITE_BASE}/?search=thor&tag=227&order=most_votes`,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `${INTERNAL_API_BASE}/polls?${LIST_QUERY_PREFIX}&order=votes&orderDir=desc&limit=5&page=1&search=thor&tag=227`,
      expect.anything()
    );
  });

  it("resolves tag info from the tag list when the poll rows lack it", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ tag: 840, tag_data: null })], 5))
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, [
        { tag: 227, name: "Spider-Man", channel_id: "1", colour: 0x2b6cb0 },
        { tag: 840, name: "Thor", channel_id: "2", colour: 0x123456 },
      ])
    );

    const payload = await data.resolveEmbedData({
      kind: "search",
      search: "loki",
      tag: 840,
      order: "newest",
    });

    expect(payload.accentColor).toBe(0x123456);
    expect(payload.og.description).toBe("5 Thor polls matching “loki”");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${INTERNAL_API_BASE}/tags`,
      expect.anything()
    );
  });

  it("falls back to a numeric tag name when no tag info exists anywhere", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ tag: 840, tag_data: null })], 5))
    );
    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));

    const payload = await data.resolveEmbedData({
      kind: "search",
      search: "loki",
      tag: 840,
      order: "newest",
    });

    expect(payload.accentColor).toBe(RED_ACCENT);
    expect(payload.og.themeColor).toBe("#ea2328");
    expect(payload.og.description).toBe("5 #840 polls matching “loki”");
  });

  it("resolves a tag browse target into tag embed data", async () => {
    const data = await loadDataModule();
    const poll = apiPoll({
      tag: 227,
      tag_data: {
        tag: 227,
        name: "Spider-Man",
        channel_id: "405892149075378199",
        colour: 0x2b6cb0,
      },
    });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiList([poll], 48)));

    const payload = await data.resolveEmbedData({
      kind: "tag",
      tag: 227,
      order: "oldest",
    });

    expect(payload.kind).toBe("tag");
    expect(payload.title).toBe("Spider-Man polls");
    expect(payload.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/tag/227.webp?order=oldest&v=${tagContentKey({ tag: 227, order: "oldest" }, [poll])}`
    );
    expect(payload.og.description).toBe(
      "48 Spider-Man polls on the Marvel Discord"
    );
    expect(payload.og.themeColor).toBe("#2b6cb0");
    expect(payload.buttons).toStrictEqual([
      {
        label: "Browse 48 Spider-Man polls",
        url: `${SITE_BASE}/?tag=227&order=oldest`,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `${INTERNAL_API_BASE}/polls?${LIST_QUERY_PREFIX}&order=time&orderDir=asc&limit=5&page=1&tag=227`,
      expect.anything()
    );
  });

  it("degrades a failing search to the home payload", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ id: 31000 })]))
    );

    const payload = await data.resolveEmbedData({
      kind: "search",
      search: "thor",
      order: "newest",
    });

    expect(payload.kind).toBe("home");
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
      { label: "View latest poll", url: `${SITE_BASE}/?type=id&search=31000` },
    ]);
  });

  it("degrades a failing tag browse to the brand payload", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));

    const payload = await data.resolveEmbedData({
      kind: "tag",
      tag: 227,
      order: "newest",
    });

    expect(payload.kind).toBe("home");
    expect(payload.pngUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
    expect(payload.buttons).toStrictEqual([
      { label: "Open polls", url: `${SITE_BASE}/` },
    ]);
  });
});

describe("API base trailing-slash normalization", () => {
  it("strips a trailing slash from the internal API base before fetching", async () => {
    const data = await loadDataModule({
      internalApiBase: `${INTERNAL_API_BASE}/`,
    });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiPoll()));

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      `${INTERNAL_API_BASE}/polls/31372`,
      expect.anything()
    );
  });

  it("strips a trailing slash from the public API base when building asset URLs", async () => {
    const data = await loadDataModule({
      publicApiBase: `${PUBLIC_API_BASE}/`,
    });
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiPoll()));

    const resolved = await data.resolvePollEmbed(31372);

    expect(resolved.ok).toBe(true);
    if (!resolved.ok) throw new Error("expected an ok resolution");
    expect(resolved.data.pngUrl).toBe(
      `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(apiPoll())}`
    );
    expect(resolved.data.og.imageUrl).toBe(
      `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(apiPoll())}`
    );
  });
});

describe("resolveEmbedMetadata target routing", () => {
  it("routes non-home targets through resolveEmbedData", async () => {
    const data = await loadDataModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiList([apiPoll()], 48)));

    const payload = await data.resolveEmbedMetadata({
      kind: "search",
      search: "thor",
      order: "newest",
    });

    expect(payload.kind).toBe("search");
    expect(payload.title).toBe("Polls matching “thor”");
  });
});

describe("og image url format", () => {
  it("pins the .webp extension on every embed kind", async () => {
    const data = await loadDataModule();
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(`${INTERNAL_API_BASE}/polls/`))
        return jsonResponse(200, apiPoll());
      if (url.startsWith(`${INTERNAL_API_BASE}/polls?`))
        return jsonResponse(200, apiList([apiPoll()]));
      if (url.startsWith(`${INTERNAL_API_BASE}/tags`))
        return jsonResponse(200, [apiPoll().tag_data]);
      throw new Error(`unexpected fetch ${url}`);
    });

    const targets: EmbedTarget[] = [
      { kind: "poll", pollId: 31372 },
      { kind: "search", search: "thor", order: "newest" },
      { kind: "tag", tag: 227, order: "newest" },
      { kind: "home" },
    ];
    for (const target of targets) {
      const payload = await data.resolveEmbedData(target);
      expect(payload.pngUrl).toContain("/og/");
      expect(new URL(payload.pngUrl).pathname.endsWith(".webp")).toBe(true);
      expect(payload.og.imageUrl).toBe(payload.pngUrl);
    }
  });

  it("pins the .webp extension on the brand fallback url", async () => {
    const data = await loadDataModule();
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));

    const payload = await data.resolveEmbedData({ kind: "home" });

    expect(payload.pngUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
    expect(payload.og.imageUrl).toBe(`${PUBLIC_API_BASE}/og/home.webp`);
  });
});
