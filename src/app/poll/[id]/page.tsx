import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { buildEmbedHref } from "@/lib/embed/href";
import {
  probeOgImageDims,
  resolvePollEmbed,
  SITE_BASE,
} from "@/lib/embed/data";
import { normWs } from "@/lib/embed/text";
import type { PayloadOg } from "@/lib/embed/payload";
import { getContrastColorFromInt, intToColorHex } from "@/utils";

interface PollPageProps {
  params: Promise<{ id: string }>;
}

const RED_ACCENT = 0xea2328;

const loadPoll = cache(async (pollId: number) => {
  const resolution = await resolvePollEmbed(pollId);
  if (!resolution.ok && resolution.kind === "upstream") {
    throw new Error(
      `Poll ${pollId} could not be loaded: polls API is unavailable (upstream failure)`
    );
  }
  return resolution;
});

function parsePollId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

function toMetadata(
  og: PayloadOg,
  dims: { width: number; height: number } | null
): Metadata {
  return {
    title: og.title,
    ...(og.description !== undefined ? { description: og.description } : {}),
    openGraph: {
      type: "website",
      title: og.title,
      ...(og.description !== undefined ? { description: og.description } : {}),
      siteName: "Marvel Discord",
      images: [
        {
          url: og.imageUrl,
          ...(dims !== null
            ? { width: dims.width, height: dims.height }
            : {}),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
    },
  };
}

export async function generateMetadata({
  params,
}: PollPageProps): Promise<Metadata> {
  const { id } = await params;
  const pollId = parsePollId(id);
  const resolved = pollId !== null ? await loadPoll(pollId) : null;
  if (resolved === null || !resolved.ok) return {};
  const dims = await probeOgImageDims(resolved.data.og.imageUrl);
  return toMetadata(resolved.data.og, dims);
}

export async function generateViewport({
  params,
}: PollPageProps): Promise<Viewport> {
  const { id } = await params;
  const pollId = parsePollId(id);
  const resolved = pollId !== null ? await loadPoll(pollId) : null;
  return {
    themeColor:
      resolved !== null && resolved.ok
        ? resolved.data.og.themeColor
        : intToColorHex(RED_ACCENT),
  };
}

export default async function PollPage({ params }: PollPageProps) {
  const { id } = await params;
  const pollId = parsePollId(id);
  const resolved = pollId !== null ? await loadPoll(pollId) : null;
  if (resolved === null || !resolved.ok) notFound();
  const { poll, data } = resolved;
  const tagName = poll.tag_data?.name ?? null;
  const tagColor = poll.tag_data?.colour ?? RED_ACCENT;

  return (
    <>
      <link
        rel="discord:component-embed"
        href={buildEmbedHref(SITE_BASE, { kind: "poll", pollId: poll.id })}
      />
      <main style={{ maxWidth: "640px", margin: "2rem auto", padding: "0 1rem" }}>
        <article
          style={{
            background: "#fff",
            color: "#1a1a1a",
            border: "1px solid #e3e3e5",
            borderRadius: "12px",
            overflow: "hidden",
            boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
          }}
        >
          <header style={{ padding: "1rem 1.25rem 0.5rem" }}>
            {tagName !== null && (
              <span
                style={{
                  display: "inline-block",
                  background: intToColorHex(tagColor),
                  color: getContrastColorFromInt(tagColor),
                  borderRadius: "999px",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  padding: "0.15rem 0.7rem",
                  marginBottom: "0.5rem",
                }}
              >
                {tagName}
              </span>
            )}
            {poll.show_question && (
              <h1
                style={{
                  margin: 0,
                  fontSize: "1.25rem",
                  lineHeight: 1.4,
                  overflowWrap: "break-word",
                }}
              >
                {normWs(poll.question)}
              </h1>
            )}
          </header>
          {poll.image != null && (
            <img
              src={poll.image}
              alt={data.altText}
              style={{ display: "block", width: "100%" }}
            />
          )}
          <ol style={{ margin: 0, padding: "1rem 1.25rem", listStyle: "none" }}>
            {poll.choices.map((choice, index) => (
              <li
                key={index}
                style={{
                  padding: "0.4rem 0",
                  borderBottom: "1px solid #f0f0f2",
                  overflowWrap: "break-word",
                }}
              >
                {choice}
              </li>
            ))}
          </ol>
          <div style={{ padding: "1rem 1.25rem 1.5rem" }}>
            <a
              href={`/?type=id&search=${poll.id}`}
              style={{
                display: "inline-block",
                background: intToColorHex(RED_ACCENT),
                color: "#fff",
                fontWeight: 600,
                borderRadius: "8px",
                padding: "0.5rem 1rem",
                textDecoration: "none",
              }}
            >
              Open interactive poll
            </a>
          </div>
        </article>
      </main>
    </>
  );
}
