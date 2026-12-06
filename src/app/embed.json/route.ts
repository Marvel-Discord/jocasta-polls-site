import { parseEmbedParams } from "@/lib/embed/params";
import { resolveEmbedData } from "@/lib/embed/data";
import { buildComponentEmbed } from "@/lib/embed/payload";

export async function GET(request: Request): Promise<Response> {
  const target = parseEmbedParams(new URL(request.url).searchParams);
  const data = await resolveEmbedData(target);
  const payload = buildComponentEmbed(data);
  return new Response(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300, s-maxage=600",
    },
  });
}
