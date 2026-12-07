import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { homeContentKey, pollContentKey } from "@/lib/embed/version";

vi.mock("@/app/polls-app", () => ({ default: () => null }));

const INTERNAL_API_BASE = "http://internal-api.test/api/v1";
const PUBLIC_API_BASE = "https://public-api.test/api/v1";
const SITE_BASE = "https://polls-site.test";
const GUILD_ID = "281648235557421056";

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

type PageModule = typeof import("@/app/page");

const fetchMock = vi.fn<typeof fetch>();

async function loadPageModule(): Promise<PageModule> {
  vi.resetModules();
  vi.stubEnv("POLLS_API_INTERNAL_URL", INTERNAL_API_BASE);
  vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", PUBLIC_API_BASE);
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", SITE_BASE);
  vi.stubEnv("NEXT_PUBLIC_GUILD_ID", GUILD_ID);
  return import("@/app/page");
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function dimsResponse(width: number, height: number): Response {
  return new Response(null, {
    status: 200,
    headers: {
      "x-final-width": String(width),
      "x-final-height": String(height),
    },
  });
}

function pastIso(): string {
  return new Date(Date.now() - 86_400_000).toISOString();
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

const POLL_SEARCH_PARAMS = Promise.resolve({ type: "id", search: "31372" });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("root page generateMetadata poll target", () => {
  it("emits rich per-poll metadata with probed image dimensions", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiPoll()));
    fetchMock.mockResolvedValueOnce(dimsResponse(1200, 630));

    const metadata = await page.generateMetadata({
      searchParams: POLL_SEARCH_PARAMS,
    });

    expect(metadata.title).toBe(
      "Which 2026 ongoing comic debut was your favourite?"
    );
    expect(metadata.description).toBe("Vote on Marvel Discord polls");
    expect(metadata.openGraph).toStrictEqual({
      type: "website",
      title: "Which 2026 ongoing comic debut was your favourite?",
      description: "Vote on Marvel Discord polls",
      siteName: "Marvel Discord",
      images: [
        {
          url: `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(apiPoll())}`,
          width: 1200,
          height: 630,
        },
      ],
    });
    expect(metadata.twitter).toStrictEqual({ card: "summary_large_image" });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(apiPoll())}`,
      expect.objectContaining({ method: "HEAD" })
    );
  });

  it("omits image dimensions when the probe fails", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiPoll()));
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

    const metadata = await page.generateMetadata({
      searchParams: POLL_SEARCH_PARAMS,
    });

    expect(metadata.openGraph?.images).toStrictEqual([
      { url: `${PUBLIC_API_BASE}/og/poll/31372.webp?v=${pollContentKey(apiPoll())}` },
    ]);
    expect(metadata.twitter).toStrictEqual({ card: "summary_large_image" });
  });

  it("falls back to home metadata for an unknown poll", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(404, { message: "Poll not found" })
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ id: 31000 })]))
    );

    const metadata = await page.generateMetadata({
      searchParams: POLL_SEARCH_PARAMS,
    });

    expect(metadata.title).toBe("Marvel Discord Polls");
    expect(metadata.description).toBe(
      "Vote on Marvel polls – created by the Marvel Discord"
    );
    expect(metadata.openGraph?.images).toStrictEqual([
      {
        url: `${PUBLIC_API_BASE}/og/home.webp?v=${homeContentKey([apiPoll({ id: 31000 })])}`,
      },
    ]);
    expect(metadata.twitter).toBeUndefined();
  });

  it("emits versioned home metadata for the home target after one list call", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, apiList([apiPoll({ id: 31000 })]))
    );

    const metadata = await page.generateMetadata({
      searchParams: Promise.resolve({}),
    });

    expect(metadata.title).toBe("Marvel Discord Polls");
    expect(metadata.openGraph).toStrictEqual({
      type: "website",
      title: "Marvel Discord Polls",
      description: "Vote on Marvel polls – created by the Marvel Discord",
      siteName: "Marvel Discord",
      images: [
        { url: `${PUBLIC_API_BASE}/og/home.webp?v=${homeContentKey([apiPoll({ id: 31000 })])}` },
      ],
    });
    expect(metadata.twitter).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to the unversioned brand url for the home target when the list fails", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(503, {}));

    const metadata = await page.generateMetadata({
      searchParams: Promise.resolve({}),
    });

    expect(metadata.title).toBe("Marvel Discord Polls");
    expect(metadata.openGraph?.images).toStrictEqual([
      { url: `${PUBLIC_API_BASE}/og/home.webp` },
    ]);
    expect(metadata.twitter).toBeUndefined();
  });
});

describe("root page generateViewport poll target", () => {
  it("uses the poll tag hex as the theme color", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiPoll()));

    const viewport = await page.generateViewport({
      searchParams: POLL_SEARCH_PARAMS,
    });

    expect(viewport).toStrictEqual({ themeColor: "#2b6cb0" });
  });

  it("defers to the layout theme color when the poll is unknown", async () => {
    const page = await loadPageModule();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(404, { message: "Poll not found" })
    );
    fetchMock.mockResolvedValueOnce(jsonResponse(200, apiList([])));

    const viewport = await page.generateViewport({
      searchParams: POLL_SEARCH_PARAMS,
    });

    expect(viewport).toStrictEqual({});
  });

  it("defers to the layout theme color for non-poll targets", async () => {
    const page = await loadPageModule();

    const viewport = await page.generateViewport({
      searchParams: Promise.resolve({ search: "thor" }),
    });

    expect(viewport).toStrictEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("root page discord component-embed link", () => {
  it("emits the link tag with the required type attribute for a poll target", async () => {
    const page = await loadPageModule();
    const root = await page.default({
      searchParams: Promise.resolve({ type: "id", search: "31372" }),
    });

    expect(renderToStaticMarkup(root)).toBe(
      '<link rel="discord:component-embed" href="https://polls-site.test/embed.json?poll=31372" type="application/json"/>'
    );
  });

  it("emits the link tag with the required type attribute for the home target", async () => {
    const page = await loadPageModule();
    const root = await page.default({
      searchParams: Promise.resolve({}),
    });

    expect(renderToStaticMarkup(root)).toBe(
      '<link rel="discord:component-embed" href="https://polls-site.test/embed.json" type="application/json"/>'
    );
  });
});
