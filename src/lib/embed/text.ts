const TITLE_MAX_BYTES = 70;
const TITLE_MAX_LINES = 3;
const DESCRIPTION_MAX_BYTES = 350;
const ELLIPSIS = "…";
const encoder = new TextEncoder();
const ELLIPSIS_BYTES = encoder.encode(ELLIPSIS).length;

export function normWs(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function byteLength(value: string): number {
  return encoder.encode(value).length;
}

export function truncateUtf8(
  value: string,
  maxBytes: number
): string {
  if (byteLength(value) <= maxBytes) return value;
  if (maxBytes < ELLIPSIS_BYTES) return "";
  const limit = maxBytes - ELLIPSIS_BYTES;
  let cut = 0;
  let bytes = 0;
  for (const char of value) {
    const charBytes = encoder.encode(char).length;
    if (bytes + charBytes > limit) break;
    bytes += charBytes;
    cut += char.length;
  }
  return value.slice(0, cut).replace(/\s+$/, "") + ELLIPSIS;
}

function stripMarkdown(value: string): string {
  return value.replace(/[*_#`]/g, "");
}

function stripMentions(value: string): string {
  return value.replace(/<@!?(\d+)>/g, "@user");
}

export function ogTitleFromQuestion(
  question: string | null | undefined
): string {
  const lines = String(question ?? "")
    .split(/\r?\n/)
    .slice(0, TITLE_MAX_LINES)
    .join(" ");
  return truncateUtf8(normWs(lines), TITLE_MAX_BYTES);
}

export function ogDescriptionFromPoll(
  description: string | null | undefined
): string | undefined {
  if (description == null) return undefined;
  const snippet = truncateUtf8(
    normWs(stripMarkdown(stripMentions(String(description)))),
    DESCRIPTION_MAX_BYTES
  );
  return snippet === "" ? undefined : snippet;
}
