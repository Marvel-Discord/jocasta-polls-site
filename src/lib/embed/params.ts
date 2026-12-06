const ID_SEARCH_PREFIX_PATTERN = /^id:\s*/i;

const ORDERS = [
  "newest",
  "oldest",
  "most_votes",
  "least_votes",
] as const;

export type Order = (typeof ORDERS)[number];

export type EmbedTarget =
  | { kind: "home" }
  | { kind: "poll"; pollId: number }
  | { kind: "search"; search: string; tag?: number; order: Order }
  | { kind: "tag"; tag: number; order: Order };

function stripIdSearchPrefix(value: string): string | null {
  const trimmed = value.trim();
  return ID_SEARCH_PREFIX_PATTERN.test(trimmed)
    ? trimmed.replace(ID_SEARCH_PREFIX_PATTERN, "")
    : null;
}

function parseOrder(value: string | null): Order {
  return (ORDERS as readonly string[]).includes(value ?? "")
    ? (value as Order)
    : "newest";
}

function parseTag(value: string | null): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed !== 0 ? parsed : undefined;
}

export function toUrlSearchParams(
  record: Record<string, string | string[] | undefined>
): URLSearchParams {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const entry of value) searchParams.append(key, entry);
    } else {
      searchParams.append(key, value);
    }
  }
  return searchParams;
}

export function parseEmbedParams(searchParams: URLSearchParams): EmbedTarget {
  const pollParam = searchParams.get("poll");
  if (pollParam !== null && /^\d+$/.test(pollParam.trim())) {
    return { kind: "poll", pollId: Number(pollParam.trim()) };
  }

  const order = parseOrder(searchParams.get("order"));
  const tag = parseTag(searchParams.get("tag"));
  const rawSearch = searchParams.get("search") ?? "";

  let search: string | undefined;
  if (searchParams.get("type") === "id") {
    const stripped = stripIdSearchPrefix(rawSearch) ?? rawSearch.trim();
    if (/^\d+$/.test(stripped)) {
      return { kind: "poll", pollId: Number(stripped) };
    }
    if (stripped !== "") {
      search = stripped;
    }
  } else if (rawSearch !== "") {
    search = rawSearch;
  }

  if (search !== undefined) {
    return tag !== undefined
      ? { kind: "search", search, tag, order }
      : { kind: "search", search, order };
  }
  if (tag !== undefined) {
    return { kind: "tag", tag, order };
  }
  return { kind: "home" };
}
