import type { Tag } from "@/types/jocasta";

export type TagSortKey =
  | "default"
  | "name-asc"
  | "name-desc"
  | "polls-desc"
  | "polls-asc"
  | "recent-poll-desc"
  | "recent-poll-asc"
  | "modified-desc"
  | "modified-asc";

export interface TagSortOption {
  value: TagSortKey;
  label: string;
  needsStats?: boolean;
}

export const TAG_SORT_OPTIONS: TagSortOption[] = [
  { value: "default", label: "Default" },
  { value: "name-asc", label: "Alphabetical (A–Z)" },
  { value: "name-desc", label: "Alphabetical (Z–A)" },
  { value: "polls-desc", label: "Most polls", needsStats: true },
  { value: "polls-asc", label: "Least polls", needsStats: true },
  { value: "recent-poll-desc", label: "Most recent poll", needsStats: true },
  { value: "recent-poll-asc", label: "Least recent poll", needsStats: true },
  { value: "modified-desc", label: "Most recently modified", needsStats: true },
  { value: "modified-asc", label: "Least recently modified", needsStats: true },
];

export function availableSortOptions(hasStats: boolean): TagSortOption[] {
  return TAG_SORT_OPTIONS.filter((option) => !option.needsStats || hasStats);
}

export function hasTagStats(tags: Tag[]): boolean {
  return tags.some((tag) => tag.poll_count !== undefined);
}

const byName = (a: Tag, b: Tag) => a.name.localeCompare(b.name);

const timeDesc = (
  a: string | null | undefined,
  b: string | null | undefined
) => {
  const at = a ? new Date(a).getTime() : null;
  const bt = b ? new Date(b).getTime() : null;
  if (at === null && bt === null) return 0;
  if (at === null) return 1;
  if (bt === null) return -1;
  return bt - at;
};

const timeAsc = (
  a: string | null | undefined,
  b: string | null | undefined
) => {
  const at = a ? new Date(a).getTime() : null;
  const bt = b ? new Date(b).getTime() : null;
  if (at === null && bt === null) return 0;
  if (at === null) return 1;
  if (bt === null) return -1;
  return at - bt;
};

export function sortTagEntries(tags: Tag[], key: TagSortKey): Tag[] {
  const list = [...tags];
  switch (key) {
    case "default":
      return list;
    case "name-asc":
      return list.sort((a, b) => byName(a, b));
    case "name-desc":
      return list.sort((a, b) => byName(b, a));
    case "polls-desc":
      return list.sort(
        (a, b) => (b.poll_count ?? 0) - (a.poll_count ?? 0) || byName(a, b)
      );
    case "polls-asc":
      return list.sort(
        (a, b) => (a.poll_count ?? 0) - (b.poll_count ?? 0) || byName(a, b)
      );
    case "recent-poll-desc":
      return list.sort(
        (a, b) => timeDesc(a.last_poll_at, b.last_poll_at) || byName(a, b)
      );
    case "recent-poll-asc":
      return list.sort(
        (a, b) => timeAsc(a.last_poll_at, b.last_poll_at) || byName(a, b)
      );
    case "modified-desc":
      return list.sort(
        (a, b) => timeDesc(a.updated_at, b.updated_at) || byName(a, b)
      );
    case "modified-asc":
      return list.sort(
        (a, b) => timeAsc(a.updated_at, b.updated_at) || byName(a, b)
      );
  }
}
