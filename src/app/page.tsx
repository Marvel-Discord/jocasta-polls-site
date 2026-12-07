import type { Metadata, Viewport } from "next";
import { cache } from "react";
import { buildEmbedHref } from "@/lib/embed/href";
import { parseEmbedParams, toUrlSearchParams } from "@/lib/embed/params";
import type { EmbedTarget } from "@/lib/embed/params";
import { probeOgImageDims, resolveEmbedMetadata, SITE_BASE } from "@/lib/embed/data";
import type { PayloadData, PayloadOg } from "@/lib/embed/payload";
import PollsApp from "./polls-app";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const loadPollData = cache(async (pollId: number): Promise<PayloadData> =>
  resolveEmbedMetadata({ kind: "poll", pollId })
);

const loadHomeData = cache(async (): Promise<PayloadData> =>
  resolveEmbedMetadata({ kind: "home" })
);

function loadEmbedData(target: EmbedTarget): Promise<PayloadData> {
  if (target.kind === "poll") return loadPollData(target.pollId);
  if (target.kind === "home") return loadHomeData();
  return resolveEmbedMetadata(target);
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
          ...(dims !== null ? { width: dims.width, height: dims.height } : {}),
        },
      ],
    },
  };
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const target = parseEmbedParams(toUrlSearchParams(await searchParams));
  const data = await loadEmbedData(target);
  if (data.kind !== "poll") return toMetadata(data.og, null);
  const dims = await probeOgImageDims(data.og.imageUrl);
  return {
    ...toMetadata(data.og, dims),
    twitter: { card: "summary_large_image" },
  };
}

export async function generateViewport({
  searchParams,
}: PageProps): Promise<Viewport> {
  const target = parseEmbedParams(toUrlSearchParams(await searchParams));
  if (target.kind !== "poll") return {};
  const data = await loadEmbedData(target);
  return data.kind === "poll" ? { themeColor: data.og.themeColor } : {};
}

export default async function Page({ searchParams }: PageProps) {
  const target = parseEmbedParams(toUrlSearchParams(await searchParams));
  return (
    <>
      <link
        rel="discord:component-embed"
        href={buildEmbedHref(SITE_BASE, target)}
        type="application/json"
      />
      <PollsApp />
    </>
  );
}
