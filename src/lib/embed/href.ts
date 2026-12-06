import type { EmbedTarget } from "@/lib/embed/params";

export function buildEmbedHref(
  baseUrl: string,
  target: EmbedTarget
): string {
  const base = baseUrl.replace(/\/+$/, "");
  switch (target.kind) {
    case "poll":
      return `${base}/embed.json?poll=${target.pollId}`;
    case "search": {
      const params = new URLSearchParams({ search: target.search });
      if (target.tag !== undefined) {
        params.set("tag", String(target.tag));
      }
      if (target.order !== "newest") {
        params.set("order", target.order);
      }
      return `${base}/embed.json?${params.toString()}`;
    }
    case "tag": {
      const params = new URLSearchParams({ tag: String(target.tag) });
      if (target.order !== "newest") {
        params.set("order", target.order);
      }
      return `${base}/embed.json?${params.toString()}`;
    }
    case "home":
      return `${base}/embed.json`;
  }
}
