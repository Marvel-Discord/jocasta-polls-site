import { describe, it, expect } from "vitest";
import {
  buildButtons,
  buildComponentEmbed,
  byteGuard,
  type ComponentEmbedPayload,
  type PayloadData,
} from "@/lib/embed/payload";

const BASE = "https://polls.marvelcord.com";

const POLL_DATA: PayloadData = {
  kind: "poll",
  title: "Which 2026 ongoing comic debut was your favourite?",
  accentColor: 15344424,
  pngUrl: "https://polls-api.marvelcord.com/api/v1/og/poll/31372.webp",
  endUnix: 1765000000,
  buttons: [
    {
      label: "View in browser",
      url: "https://polls.marvelcord.com/?type=id&search=31372",
      emoji: { name: "🔗" },
    },
    {
      label: "Discuss in Discord",
      url: "https://discord.com/channels/405892149075378176/405892149075378199/1579007975920504963",
    },
  ],
  altText: "Poll card graphic with question, artwork and total votes",
  og: {
    title: "Which 2026 ongoing comic debut was your favourite?",
    description: "Vote on Marvel Discord polls",
    imageUrl: "https://polls-api.marvelcord.com/api/v1/og/poll/31372.webp",
    imageWidth: 2000,
    imageHeight: 1050,
    themeColor: "#ea2328",
  },
};

describe("byteGuard", () => {
  it("passes payloads within the 3000 byte budget", () => {
    expect(byteGuard({ component: { type: 17 } })).toEqual({
      ok: true,
      bytes: 25,
    });
  });

  it("rejects payloads over budget", () => {
    const result = byteGuard({ padding: "x".repeat(4000) });
    expect(result.ok).toBe(false);
    expect(result.bytes).toBeGreaterThan(3000);
  });

  it("passes at exactly 3000 bytes", () => {
    const payload = { a: "x".repeat(2992) };
    expect(byteGuard(payload)).toEqual({ ok: true, bytes: 3000 });
  });

  it("measures utf-8 bytes, not utf-16 code units", () => {
    expect(byteGuard("🔗")).toEqual({ ok: true, bytes: 6 });
  });
});

describe("buildButtons", () => {
  it("builds poll buttons with the browser link and message link", () => {
    const messageUrl =
      "https://discord.com/channels/405892149075378176/405892149075378199/1579007975920504963";
    expect(
      buildButtons(BASE, { kind: "poll", pollId: 31372, messageUrl })
    ).toStrictEqual([
      {
        label: "View in browser",
        url: `${BASE}/?type=id&search=31372`,
        emoji: { name: "🔗" },
      },
      { label: "Discuss in Discord", url: messageUrl },
    ]);
  });

  it("omits the discuss button when no message url is available", () => {
    expect(buildButtons(BASE, { kind: "poll", pollId: 31372 })).toStrictEqual([
      {
        label: "View in browser",
        url: `${BASE}/?type=id&search=31372`,
        emoji: { name: "🔗" },
      },
    ]);
  });

  it("builds search buttons with total, tag and order", () => {
    expect(
      buildButtons(BASE, {
        kind: "search",
        search: "thor",
        tag: 227,
        order: "most_votes",
        total: 48,
      })
    ).toStrictEqual([
      {
        label: "View all 48 results",
        url: `${BASE}/?search=thor&tag=227&order=most_votes`,
      },
    ]);
  });

  it("builds search buttons without tag and order at defaults", () => {
    expect(
      buildButtons(BASE, {
        kind: "search",
        search: "spider man",
        order: "newest",
        total: 0,
      })
    ).toStrictEqual([
      { label: "View all 0 results", url: `${BASE}/?search=spider+man` },
    ]);
  });

  it("builds tag buttons with count and name", () => {
    expect(
      buildButtons(BASE, {
        kind: "tag",
        tagId: 227,
        tagName: "Spider-Man",
        total: 48,
        order: "newest",
      })
    ).toStrictEqual([
      { label: "Browse 48 Spider-Man polls", url: `${BASE}/?tag=227` },
    ]);
  });

  it("builds tag buttons with a non-default order", () => {
    expect(
      buildButtons(BASE, {
        kind: "tag",
        tagId: 840,
        tagName: "Thor",
        total: 12,
        order: "oldest",
      })
    ).toStrictEqual([
      { label: "Browse 12 Thor polls", url: `${BASE}/?tag=840&order=oldest` },
    ]);
  });

  it("builds home buttons with the latest poll link", () => {
    expect(
      buildButtons(BASE, { kind: "home", latestPollId: 31372 })
    ).toStrictEqual([
      { label: "Open polls", url: `${BASE}/` },
      { label: "View latest poll", url: `${BASE}/?type=id&search=31372` },
    ]);
  });

  it("omits the latest poll button when no latest poll exists", () => {
    expect(
      buildButtons(BASE, { kind: "home", latestPollId: null })
    ).toStrictEqual([{ label: "Open polls", url: `${BASE}/` }]);
  });

  it("normalizes trailing slashes on the base url", () => {
    expect(
      buildButtons(`${BASE}/`, { kind: "home", latestPollId: null })
    ).toStrictEqual([{ label: "Open polls", url: `${BASE}/` }]);
  });

  it("normalizes trailing slashes on poll urls", () => {
    expect(
      buildButtons(`${BASE}/`, { kind: "poll", pollId: 31372 })
    ).toStrictEqual([
      {
        label: "View in browser",
        url: `${BASE}/?type=id&search=31372`,
        emoji: { name: "🔗" },
      },
    ]);
  });
});

function actionRow(payload: ComponentEmbedPayload) {
  return payload.component.components.find((child) => child.type === 1);
}

function buttonLabels(payload: ComponentEmbedPayload) {
  const row = actionRow(payload);
  return row ? row.components.map((button) => button.label) : [];
}

function firstButton(payload: ComponentEmbedPayload) {
  const row = actionRow(payload);
  if (!row || row.components.length === 0) {
    throw new Error("payload has no buttons");
  }
  return row.components[0];
}

function hasTimestamp(payload: ComponentEmbedPayload) {
  return payload.component.components.some(
    (child) => child.type === 10 && child.content.startsWith("Poll ends <t:")
  );
}

describe("buildComponentEmbed", () => {
  it("produces the approved container structure", () => {
    expect(buildComponentEmbed(POLL_DATA)).toStrictEqual({
      component: {
        type: 17,
        accent_color: 15344424,
        components: [
          { type: 10, content: "## Marvel Discord Polls" },
          { type: 10, content: "Poll ends <t:1765000000:R>" },
          {
            type: 12,
            items: [
              {
                media: {
                  url: "https://polls-api.marvelcord.com/api/v1/og/poll/31372.webp",
                },
                description:
                  "Poll card graphic with question, artwork and total votes",
              },
            ],
          },
          {
            type: 1,
            components: [
              {
                type: 2,
                style: 5,
      url: "https://polls.marvelcord.com/?type=id&search=31372",
                label: "View in browser",
                emoji: { name: "🔗" },
              },
              {
                type: 2,
                style: 5,
                url: "https://discord.com/channels/405892149075378176/405892149075378199/1579007975920504963",
                label: "Discuss in Discord",
              },
            ],
          },
        ],
      },
    });
  });

  it("leads every embed kind with a heading text display", () => {
    for (const kind of ["poll", "home", "search", "tag"] as const) {
      const payload = buildComponentEmbed({ ...POLL_DATA, kind });
      const first = payload.component.components[0];
      if (first?.type !== 10) {
        throw new Error(`expected a text display header for ${kind} embeds`);
      }
      expect(first.content.startsWith("## ")).toBe(true);
    }
  });

  it("does not degrade a realistic poll payload", () => {
    const payload = buildComponentEmbed(POLL_DATA);
    expect(byteGuard(payload).ok).toBe(true);
    expect(buttonLabels(payload)).toEqual([
      "View in browser",
      "Discuss in Discord",
    ]);
    expect(hasTimestamp(payload)).toBe(true);
    expect("emoji" in firstButton(payload)).toBe(true);
  });

  it("omits the timestamp when endUnix is null", () => {
    const payload = buildComponentEmbed({ ...POLL_DATA, endUnix: null });
    expect(hasTimestamp(payload)).toBe(false);
    expect(payload.component.components).toHaveLength(3);
  });

  it("omits the action row when there are no buttons", () => {
    const payload = buildComponentEmbed({ ...POLL_DATA, buttons: [] });
    expect(actionRow(payload)).toBeUndefined();
    expect(payload.component.components).toHaveLength(3);
  });

  it("omits the emoji key when a button has no emoji", () => {
    const payload = buildComponentEmbed({
      ...POLL_DATA,
      buttons: [{ label: "Open polls", url: "https://polls.marvelcord.com/" }],
    });
    expect(firstButton(payload)).toStrictEqual({
      type: 2,
      style: 5,
      url: "https://polls.marvelcord.com/",
      label: "Open polls",
    });
  });

  it("carries the versioned image url into the media gallery", () => {
    const versioned = `${POLL_DATA.pngUrl}?v=0123456789abcdef`;
    const payload = buildComponentEmbed({
      ...POLL_DATA,
      pngUrl: versioned,
      og: { ...POLL_DATA.og, imageUrl: versioned },
    });
    const gallery = payload.component.components.find(
      (child) => child.type === 12
    );
    expect(gallery).toMatchObject({
      type: 12,
      items: [{ media: { url: versioned } }],
    });
  });

  it("keeps the brand payload within the byte budget", () => {
    const brand: PayloadData = {
      kind: "home",
      title: "Jocasta Polls",
      accentColor: 0xea2328,
      pngUrl: "https://polls-api.marvelcord.com/api/v1/og/home.webp",
      endUnix: null,
      buttons: [{ label: "Open polls", url: "https://polls.marvelcord.com/" }],
      altText: "Marvel Discord polls overview card",
      og: {
        title: "Jocasta Polls",
        description: "Polls for the Marvel Discord",
        imageUrl: "https://polls-api.marvelcord.com/api/v1/og/home.webp",
        themeColor: "#ea2328",
      },
    };
    expect(byteGuard(buildComponentEmbed(brand)).ok).toBe(true);
  });
});

function oversizedData(altLen: number): PayloadData {
  return {
    ...POLL_DATA,
    altText: "a".repeat(altLen),
    buttons: [
      {
        label: "View in browser",
        url: "https://polls.marvelcord.com/?type=id&search=31372",
        emoji: { name: "🔗" },
      },
      {
        label: "Discuss in Discord",
        url: "https://discord.com/channels/1/2/1579007975920504963",
        emoji: { name: "💬" },
      },
    ],
  };
}

function findAltLen(predicate: (data: PayloadData) => boolean): number {
  let lo = 0;
  let hi = 8000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (predicate(oversizedData(mid))) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

describe("buildComponentEmbed byte guard degradation", () => {
  it("drops emoji first", () => {
    const len = findAltLen(
      (data) => firstButton(buildComponentEmbed(data)).emoji === undefined
    );
    expect(len).toBeGreaterThan(0);
    const payload = buildComponentEmbed(oversizedData(len));
    expect(buttonLabels(payload)).toEqual([
      "View in browser",
      "Discuss in Discord",
    ]);
    expect("emoji" in firstButton(payload)).toBe(false);
    expect("emoji" in actionRow(payload)!.components[1]).toBe(false);
    expect(hasTimestamp(payload)).toBe(true);
    expect(byteGuard(payload).ok).toBe(true);
    const undegraded = buildComponentEmbed(oversizedData(len - 1));
    expect("emoji" in firstButton(undegraded)).toBe(true);
    expect(byteGuard(undegraded).ok).toBe(true);
  });

  it("drops extra buttons second", () => {
    const len = findAltLen(
      (data) => buttonLabels(buildComponentEmbed(data)).length === 1
    );
    expect(len).toBeGreaterThan(0);
    const payload = buildComponentEmbed(oversizedData(len));
    expect(buttonLabels(payload)).toEqual(["View in browser"]);
    expect("emoji" in firstButton(payload)).toBe(false);
    expect(hasTimestamp(payload)).toBe(true);
    expect(byteGuard(payload).ok).toBe(true);
  });

  it("drops the timestamp line third", () => {
    const len = findAltLen((data) => !hasTimestamp(buildComponentEmbed(data)));
    expect(len).toBeGreaterThan(0);
    const payload = buildComponentEmbed(oversizedData(len));
    expect(hasTimestamp(payload)).toBe(false);
    expect(buttonLabels(payload)).toEqual(["View in browser"]);
    expect(
      payload.component.components.some((child) => child.type === 12)
    ).toBe(true);
    expect(byteGuard(payload).ok).toBe(true);
  });

  it("serves the maximally degraded payload when the ladder is exhausted", () => {
    const payload = buildComponentEmbed(oversizedData(6000));
    expect(hasTimestamp(payload)).toBe(false);
    expect(buttonLabels(payload)).toEqual(["View in browser"]);
    expect("emoji" in firstButton(payload)).toBe(false);
    const guard = byteGuard(payload);
    expect(guard.ok).toBe(false);
    expect(guard.bytes).toBeGreaterThan(3000);
  });
});
