const POLLS_API_FALLBACK_URL = "https://polls-api.marvelcord.com/api/v1";

export function pollsApiBaseUrl(options?: {
  preferInternal?: boolean;
}): string {
  const base = options?.preferInternal
    ? (process.env.POLLS_API_INTERNAL_URL ??
      process.env.NEXT_PUBLIC_API_URL_POLLS)
    : process.env.NEXT_PUBLIC_API_URL_POLLS;
  return (base ?? POLLS_API_FALLBACK_URL).replace(/\/+$/, "");
}

export function marvelBaseUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_MARVELCORD_BASE_URL?.trim();
  const normalized = value?.replace(/\/+$/, "");
  return normalized || undefined;
}

const config = {
  publicBaseUrl: process.env.NEXT_PUBLIC_BASE_URL,
  inviteUrl: process.env.INVITE_URL,
  apiUrlPolls: pollsApiBaseUrl(),
  marvelBaseUrl: marvelBaseUrl(),
  guildId: process.env.NEXT_PUBLIC_GUILD_ID ?? "0",
  logLevel: process.env.LOG_LEVEL || process.env.NEXT_PUBLIC_LOG_LEVEL,
} as const;

export default config;
