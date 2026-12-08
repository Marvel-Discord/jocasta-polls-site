import { createHash } from "node:crypto";
import type { Order } from "@/lib/embed/params";

const KEY_HEX_CHARS = 16;

export interface PollContentSource {
  id: number;
  question: string;
  image: string | null;
  show_question: boolean;
  end_time: string | null;
  tag_data: { name: string | null; colour: number | null } | null;
}

function shortHex(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, KEY_HEX_CHARS);
}

function pollFields(poll: PollContentSource): string {
  return JSON.stringify([
    poll.id,
    poll.question,
    poll.image,
    poll.show_question,
    poll.end_time,
    poll.tag_data?.name ?? null,
    poll.tag_data?.colour ?? null,
  ]);
}

export function pollContentKey(poll: PollContentSource): string {
  return shortHex(pollFields(poll));
}

export function searchContentKey(
  target: { search: string; tag?: number; order: Order },
  polls: PollContentSource[]
): string {
  return shortHex(
    JSON.stringify([
      target.search,
      target.tag ?? null,
      target.order,
      polls.map(pollFields),
    ])
  );
}

export function tagContentKey(
  target: { tag: number; order: Order },
  polls: PollContentSource[]
): string {
  return shortHex(
    JSON.stringify([target.tag, target.order, polls.map(pollFields)])
  );
}

export function homeContentKey(polls: PollContentSource[]): string {
  return shortHex(JSON.stringify(polls.map(pollFields)));
}

export function versionedUrl(url: string, key: string | null): string {
  if (key === null) return url;
  return url.includes("?") ? `${url}&v=${key}` : `${url}?v=${key}`;
}
