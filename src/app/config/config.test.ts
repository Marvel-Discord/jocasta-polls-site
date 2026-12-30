import { afterEach, describe, expect, it, vi } from "vitest";
import { marvelBaseUrl, pollsApiBaseUrl } from "@/app/config/config";

const INTERNAL_API_BASE = "http://internal-api.test/api/v1";
const PUBLIC_API_BASE = "https://public-api.test/api/v1";
const FALLBACK_API_BASE = "https://polls-api.marvelcord.com/api/v1";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("pollsApiBaseUrl", () => {
  it("prefers the internal API URL when preferInternal is set", () => {
    vi.stubEnv("POLLS_API_INTERNAL_URL", INTERNAL_API_BASE);
    vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", PUBLIC_API_BASE);
    expect(pollsApiBaseUrl({ preferInternal: true })).toBe(INTERNAL_API_BASE);
  });

  it("falls back to the public API URL when preferInternal is set but the internal URL is unset", () => {
    vi.stubEnv("POLLS_API_INTERNAL_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", PUBLIC_API_BASE);
    expect(pollsApiBaseUrl({ preferInternal: true })).toBe(PUBLIC_API_BASE);
  });

  it("uses the public API URL for the client branch", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", PUBLIC_API_BASE);
    expect(pollsApiBaseUrl()).toBe(PUBLIC_API_BASE);
  });

  it("falls back to the default public API URL when the env vars are unset", () => {
    vi.stubEnv("POLLS_API_INTERNAL_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", undefined);
    expect(pollsApiBaseUrl()).toBe(FALLBACK_API_BASE);
    expect(pollsApiBaseUrl({ preferInternal: true })).toBe(FALLBACK_API_BASE);
  });

  it("trims trailing slashes from the resolved base in every branch", () => {
    vi.stubEnv("POLLS_API_INTERNAL_URL", `${INTERNAL_API_BASE}/`);
    vi.stubEnv("NEXT_PUBLIC_API_URL_POLLS", `${PUBLIC_API_BASE}//`);
    expect(pollsApiBaseUrl({ preferInternal: true })).toBe(INTERNAL_API_BASE);
    expect(pollsApiBaseUrl()).toBe(PUBLIC_API_BASE);
  });
});

describe("marvelBaseUrl", () => {
  it("returns undefined when the env var is unset", () => {
    vi.stubEnv("NEXT_PUBLIC_MARVELCORD_BASE_URL", undefined);
    expect(marvelBaseUrl()).toBeUndefined();
  });

  it("returns undefined when the env var is blank or only slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_MARVELCORD_BASE_URL", "   ");
    expect(marvelBaseUrl()).toBeUndefined();
    vi.stubEnv("NEXT_PUBLIC_MARVELCORD_BASE_URL", "///");
    expect(marvelBaseUrl()).toBeUndefined();
  });

  it("trims whitespace and removes trailing slashes", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_MARVELCORD_BASE_URL",
      "  https://marvel.example///  "
    );
    expect(marvelBaseUrl()).toBe("https://marvel.example");
  });

  it("exposes the normalized base on the default config", async () => {
    vi.resetModules();
    vi.stubEnv(
      "NEXT_PUBLIC_MARVELCORD_BASE_URL",
      "  https://marvel.example/  "
    );
    const { default: config } = await import("@/app/config/config");
    expect(config.marvelBaseUrl).toBe("https://marvel.example");
  });
});
