import type { Metadata } from "next";
import { buildEmbedHref } from "@/lib/embed/href";
import { parseEmbedParams, toUrlSearchParams } from "@/lib/embed/params";
import { resolveEmbedMetadata, SITE_BASE } from "@/lib/embed/data";
import PollsApp from "./polls-app";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const target = parseEmbedParams(toUrlSearchParams(await searchParams));
  const data = await resolveEmbedMetadata(target);
  const og = data.og;
  return {
    title: og.title,
    ...(og.description !== undefined
      ? { description: og.description }
      : {}),
    openGraph: {
      type: "website",
      title: og.title,
      ...(og.description !== undefined
        ? { description: og.description }
        : {}),
      siteName: "Marvel Discord",
      images: [{ url: og.imageUrl }],
    },
  };
}

export default async function Page({ searchParams }: PageProps) {
  const target = parseEmbedParams(toUrlSearchParams(await searchParams));
  return (
    <>
      <link rel="discord:component-embed" href={buildEmbedHref(SITE_BASE, target)} />
      <PollsApp />
    </>
  );
}
