import config from "@/app/config/config";
import { mapSortOrderToApiParams } from "@/utils/polls";
import { intToColorHex } from "@/utils";
import type { SortOrder } from "@/types/states";
import type { EmbedTarget, Order } from "@/lib/embed/params";
import { buildButtons, type PayloadData } from "@/lib/embed/payload";
import {
  homeContentKey,
  pollContentKey,
  searchContentKey,
  tagContentKey,
  versionedUrl,
} from "@/lib/embed/version";
import {
  normWs,
  ogDescriptionFromPoll,
  ogTitleFromQuestion,
  truncateUtf8,
} from "@/lib/embed/text";

const API_BASE = (
  process.env.POLLS_API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL_POLLS
)?.replace(/\/+$/, "");
const PUBLIC_API_BASE = (
  process.env.NEXT_PUBLIC_API_URL_POLLS ??
  "https://polls-api.marvelcord.com/api/v1"
).replace(/\/+$/, "");
const SITE_BASE = config.publicBaseUrl ?? "https://polls.marvelcord.com";
const RED_ACCENT = 0xea2328;
const FETCH_TIMEOUT_MS = 4000;
const ALT_TEXT_QUESTION_MAX_BYTES = 140;

export interface ApiTagData {
  tag: number;
  name: string | null;
  channel_id: string | null;
  colour: number | null;
}

export interface ApiPoll {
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
  tag_data: ApiTagData | null;
}

interface ApiListResponse {
  data: ApiPoll[];
  meta: { total: number };
}

export interface PollEmbedData {
  poll: ApiPoll;
  data: PayloadData;
}

export type PollEmbedFailureKind = "not_found" | "upstream";

export type PollEmbedResolution =
  | { ok: true; poll: ApiPoll; data: PayloadData }
  | { ok: false; kind: PollEmbedFailureKind };

type FetchOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; kind: PollEmbedFailureKind };

async function fetchJson<T>(path: string): Promise<FetchOutcome<T>> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (response.status === 404) return { ok: false, kind: "not_found" };
    if (!response.ok) return { ok: false, kind: "upstream" };
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, kind: "upstream" };
  }
}

function isPublished(poll: ApiPoll): boolean {
  if (poll.start_time == null) return false;
  const start = Date.parse(poll.start_time);
  return !Number.isNaN(start) && start <= Date.now();
}

function toEndUnix(endTime: string | null): number | null {
  if (endTime == null) return null;
  const ms = Date.parse(endTime);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

function orderParams(order: Order): { order: string; orderDir: string } {
  const mapped = mapSortOrderToApiParams(order as SortOrder);
  return {
    order: mapped.order ?? "time",
    orderDir: mapped.orderDir ?? "desc",
  };
}

async function fetchPoll(pollId: number): Promise<FetchOutcome<ApiPoll>> {
  return fetchJson<ApiPoll>(`/polls/${pollId}`);
}

async function fetchPolls({
  search,
  tag,
  order,
  limit,
}: {
  search?: string;
  tag?: number;
  order: Order;
  limit: number;
}): Promise<ApiListResponse | null> {
  const { order: apiOrder, orderDir } = orderParams(order);
  const params = new URLSearchParams({
    guildId: config.guildId,
    published: "true",
    order: apiOrder,
    orderDir,
    limit: String(limit),
    page: "1",
  });
  if (search !== undefined) params.set("search", search);
  if (tag !== undefined) params.set("tag", String(tag));
  const outcome = await fetchJson<ApiListResponse>(`/polls?${params.toString()}`);
  return outcome.ok ? outcome.data : null;
}

async function fetchTagList(): Promise<ApiTagData[] | null> {
  const outcome = await fetchJson<ApiTagData[]>("/tags");
  return outcome.ok ? outcome.data : null;
}

function discordMessageUrl(poll: ApiPoll): string | undefined {
  const channelId = poll.tag_data?.channel_id;
  if (channelId == null || poll.message_id == null || !poll.guild_id) {
    return undefined;
  }
  return `https://discord.com/channels/${poll.guild_id}/${channelId}/${poll.message_id}`;
}

export function pollEmbedData(poll: ApiPoll): PayloadData {
  const accentColor = poll.tag_data?.colour ?? RED_ACCENT;
  const pngUrl = versionedUrl(
    `${PUBLIC_API_BASE}/og/poll/${poll.id}.webp`,
    pollContentKey(poll)
  );
  const messageUrl = discordMessageUrl(poll);
  const title = normWs(poll.question);
  return {
    kind: "poll",
    title,
    accentColor,
    pngUrl,
    endUnix: toEndUnix(poll.end_time),
    buttons: buildButtons(SITE_BASE, {
      kind: "poll",
      pollId: poll.id,
      ...(messageUrl !== undefined ? { messageUrl } : {}),
    }),
    altText: `Marvel Discord poll: ${truncateUtf8(title, ALT_TEXT_QUESTION_MAX_BYTES)}`,
    og: {
      title: ogTitleFromQuestion(poll.question),
      description: ogDescriptionFromPoll(poll.description),
      imageUrl: pngUrl,
      themeColor: intToColorHex(accentColor),
    },
  };
}

export async function resolvePollEmbed(
  pollId: number
): Promise<PollEmbedResolution> {
  const outcome = await fetchPoll(pollId);
  if (!outcome.ok) return { ok: false, kind: outcome.kind };
  const poll = outcome.data;
  if (!isPublished(poll)) return { ok: false, kind: "not_found" };
  return { ok: true, poll, data: pollEmbedData(poll) };
}

function brandEmbedData(): PayloadData {
  const pngUrl = `${PUBLIC_API_BASE}/og/home.webp`;
  return {
    kind: "home",
    title: "Marvel Discord Polls",
    accentColor: RED_ACCENT,
    pngUrl,
    endUnix: null,
    buttons: buildButtons(SITE_BASE, { kind: "home", latestPollId: null }),
    altText: "Marvel Discord polls",
    og: {
      title: "Marvel Discord Polls",
      description: "Vote on Marvel polls – created by the Marvel Discord",
      imageUrl: pngUrl,
      themeColor: intToColorHex(RED_ACCENT),
    },
  };
}

async function homeEmbedData(): Promise<PayloadData> {
  const list = await fetchPolls({ order: "newest", limit: 6 });
  if (list === null) return brandEmbedData();
  const latestPollId = list.data.find((poll) => poll.id != null)?.id ?? null;
  if (latestPollId === null) return brandEmbedData();
  const brand = brandEmbedData();
  const pngUrl = versionedUrl(
    `${PUBLIC_API_BASE}/og/home.webp`,
    homeContentKey(list.data)
  );
  return {
    ...brand,
    pngUrl,
    og: { ...brand.og, imageUrl: pngUrl },
    buttons: buildButtons(SITE_BASE, { kind: "home", latestPollId }),
  };
}

async function resolveTagInfo(
  data: ApiPoll[],
  tagId: number
): Promise<{ name: string; colour: number | null }> {
  const fromData = data.find(
    (poll) => poll.tag_data?.tag === tagId && poll.tag_data.name != null
  )?.tag_data;
  if (fromData) return { name: fromData.name as string, colour: fromData.colour };
  const tags = await fetchTagList();
  const match = tags?.find((tag) => tag.tag === tagId && tag.name != null);
  if (match) return { name: match.name as string, colour: match.colour };
  return { name: `#${tagId}`, colour: null };
}

async function searchEmbedData(target: {
  search: string;
  tag?: number;
  order: Order;
}): Promise<PayloadData> {
  const list = await fetchPolls({
    search: target.search,
    tag: target.tag,
    order: target.order,
    limit: 5,
  });
  if (list === null) return homeEmbedData();
  const tagInfo =
    target.tag !== undefined
      ? await resolveTagInfo(list.data, target.tag)
      : undefined;
  const accentColor = tagInfo?.colour ?? RED_ACCENT;
  const params = new URLSearchParams({ search: target.search });
  if (target.tag !== undefined) params.set("tag", String(target.tag));
  params.set("order", target.order);
  const pngUrl = versionedUrl(
    `${PUBLIC_API_BASE}/og/search.webp?${params.toString()}`,
    searchContentKey(target, list.data)
  );
  const quoted = `“${target.search}”`;
  const title = `Polls matching ${quoted}`;
  return {
    kind: "search",
    title,
    accentColor,
    pngUrl,
    endUnix: null,
    buttons: buildButtons(SITE_BASE, {
      kind: "search",
      search: target.search,
      tag: target.tag,
      order: target.order,
      total: list.meta.total,
    }),
    altText: `Marvel Discord poll search results for ${quoted}`,
    og: {
      title,
      description:
        tagInfo !== undefined
          ? `${list.meta.total} ${tagInfo.name} polls matching ${quoted}`
          : `${list.meta.total} polls matching ${quoted}`,
      imageUrl: pngUrl,
      themeColor: intToColorHex(accentColor),
    },
  };
}

async function tagEmbedData(target: {
  tag: number;
  order: Order;
}): Promise<PayloadData> {
  const list = await fetchPolls({ tag: target.tag, order: target.order, limit: 5 });
  if (list === null) return homeEmbedData();
  const tagInfo = await resolveTagInfo(list.data, target.tag);
  const accentColor = tagInfo.colour ?? RED_ACCENT;
  const params = new URLSearchParams({ order: target.order });
  const pngUrl = versionedUrl(
    `${PUBLIC_API_BASE}/og/tag/${target.tag}.webp?${params.toString()}`,
    tagContentKey(target, list.data)
  );
  const title = `${tagInfo.name} polls`;
  return {
    kind: "tag",
    title,
    accentColor,
    pngUrl,
    endUnix: null,
    buttons: buildButtons(SITE_BASE, {
      kind: "tag",
      tagId: target.tag,
      tagName: tagInfo.name,
      total: list.meta.total,
      order: target.order,
    }),
    altText: `Marvel Discord ${tagInfo.name} polls`,
    og: {
      title,
      description: `${list.meta.total} ${tagInfo.name} polls on the Marvel Discord`,
      imageUrl: pngUrl,
      themeColor: intToColorHex(accentColor),
    },
  };
}

export async function resolveEmbedData(
  target: EmbedTarget
): Promise<PayloadData> {
  switch (target.kind) {
    case "poll": {
      const resolved = await resolvePollEmbed(target.pollId);
      return resolved.ok ? resolved.data : homeEmbedData();
    }
    case "search":
      return searchEmbedData(target);
    case "tag":
      return tagEmbedData(target);
    case "home":
      return homeEmbedData();
  }
}

export async function resolveEmbedMetadata(
  target: EmbedTarget
): Promise<PayloadData> {
  if (target.kind === "home") return homeEmbedData();
  return resolveEmbedData(target);
}

export async function probeOgImageDims(
  pngUrl: string
): Promise<{ width: number; height: number } | null> {
  try {
    const response = await fetch(pngUrl, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const width = Number(response.headers.get("x-final-width"));
    const height = Number(response.headers.get("x-final-height"));
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width <= 0 ||
      height <= 0
    ) {
      return null;
    }
    return { width, height };
  } catch {
    return null;
  }
}

export { SITE_BASE };
