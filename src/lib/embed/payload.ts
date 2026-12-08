import type { Order } from "@/lib/embed/params";

const BYTE_BUDGET = 3000;
const SITE_TITLE = "Marvel Discord Polls";

export type PayloadKind = "home" | "poll" | "search" | "tag";

export interface EmbedButton {
  label: string;
  url: string;
  emoji?: { name: string };
}

export interface PayloadOg {
  title: string;
  description?: string;
  imageUrl: string;
  imageWidth?: number;
  imageHeight?: number;
  themeColor: string;
}

export interface PayloadData {
  kind: PayloadKind;
  title: string;
  accentColor: number;
  pngUrl: string;
  endUnix: number | null;
  buttons: EmbedButton[];
  altText: string;
  og: PayloadOg;
}

export interface TextDisplayComponent {
  type: 10;
  content: string;
}

export interface MediaGalleryComponent {
  type: 12;
  items: Array<{ media: { url: string }; description: string }>;
}

export interface LinkButtonComponent {
  type: 2;
  style: 5;
  url: string;
  label: string;
  emoji?: { name: string };
}

export interface ActionRowComponent {
  type: 1;
  components: LinkButtonComponent[];
}

export type ComponentEmbedChild =
  | TextDisplayComponent
  | MediaGalleryComponent
  | ActionRowComponent;

export interface ComponentEmbedContainer {
  type: 17;
  accent_color: number;
  components: ComponentEmbedChild[];
}

export interface ComponentEmbedPayload {
  component: ComponentEmbedContainer;
}

export type ButtonTarget =
  | { kind: "poll"; pollId: number; messageUrl?: string }
  | {
      kind: "search";
      search: string;
      tag?: number;
      order: Order;
      total: number;
    }
  | { kind: "tag"; tagId: number; tagName: string; total: number; order: Order }
  | { kind: "home"; latestPollId: number | null };

export function byteGuard(payload: unknown): { ok: boolean; bytes: number } {
  const bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  return { ok: bytes <= BYTE_BUDGET, bytes };
}

export function pollAppUrl(baseUrl: string, pollId: number): string {
  return `${baseUrl.replace(/\/+$/, "")}/?type=id&search=${pollId}`;
}

export function buildButtons(
  baseUrl: string,
  target: ButtonTarget
): EmbedButton[] {
  const base = baseUrl.replace(/\/+$/, "");
  switch (target.kind) {
    case "poll": {
      const buttons: EmbedButton[] = [
        {
          label: "View in browser",
          url: pollAppUrl(base, target.pollId),
          emoji: { name: "🔗" },
        },
      ];
      if (target.messageUrl) {
        buttons.push({ label: "Discuss in Discord", url: target.messageUrl });
      }
      return buttons;
    }
    case "search": {
      const params = new URLSearchParams({ search: target.search });
      if (target.tag !== undefined) {
        params.set("tag", String(target.tag));
      }
      if (target.order !== "newest") {
        params.set("order", target.order);
      }
      return [
        { label: `View all ${target.total} results`, url: `${base}/?${params}` },
      ];
    }
    case "tag": {
      const params = new URLSearchParams({ tag: String(target.tagId) });
      if (target.order !== "newest") {
        params.set("order", target.order);
      }
      return [
        {
          label: `Browse ${target.total} ${target.tagName} polls`,
          url: `${base}/?${params}`,
        },
      ];
    }
    case "home": {
      const buttons: EmbedButton[] = [
        { label: "Open polls", url: `${base}/` },
      ];
      if (target.latestPollId !== null) {
        buttons.push({
          label: "View latest poll",
          url: pollAppUrl(base, target.latestPollId),
        });
      }
      return buttons;
    }
  }
}

function buttonComponent(button: EmbedButton): LinkButtonComponent {
  return {
    type: 2,
    style: 5,
    url: button.url,
    label: button.label,
    ...(button.emoji ? { emoji: button.emoji } : {}),
  };
}

function withoutEmoji(buttons: EmbedButton[]): EmbedButton[] {
  return buttons.map((button) =>
    button.emoji === undefined
      ? button
      : { label: button.label, url: button.url }
  );
}

function containerFor(
  data: PayloadData,
  buttons: EmbedButton[],
  includeTimestamp: boolean
): ComponentEmbedContainer {
  const components: ComponentEmbedChild[] = [
    { type: 10, content: `## ${SITE_TITLE}` },
  ];
  if (includeTimestamp && data.endUnix !== null) {
    components.push({
      type: 10,
      content: `Poll ends <t:${data.endUnix}:R>`,
    });
  }
  components.push({
    type: 12,
    items: [{ media: { url: data.pngUrl }, description: data.altText }],
  });
  if (buttons.length > 0) {
    components.push({
      type: 1,
      components: buttons.map(buttonComponent),
    });
  }
  return { type: 17, accent_color: data.accentColor, components };
}

export function buildComponentEmbed(
  data: PayloadData
): ComponentEmbedPayload {
  const plainButtons = withoutEmoji(data.buttons);
  const stages: ComponentEmbedContainer[] = [
    containerFor(data, data.buttons, true),
    containerFor(data, plainButtons, true),
    containerFor(data, plainButtons.slice(0, 1), true),
    containerFor(data, plainButtons.slice(0, 1), false),
  ];
  for (const container of stages) {
    if (byteGuard({ component: container }).ok) {
      return { component: container };
    }
  }
  return { component: stages[stages.length - 1] };
}
