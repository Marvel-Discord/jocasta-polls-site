import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";

vi.mock("@/api/polls/tags", () => ({
  getTags: vi.fn(),
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/contexts/ChannelsContext", () => ({
  useChannels: () => ({
    channels: [],
    getChannelName: (id: string) =>
      id === "1109032560471842826" ? "tagging" : undefined,
    loading: false,
    error: null,
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("../forms/tagDialog", () => ({
  StyledDialogContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dialog-content">{children}</div>
  ),
  StyledDialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  StyledDialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  TagForm: (props: {
    editingTag: unknown;
    onTagCreated: (t: unknown) => void;
    onTagUpdated?: (t: unknown) => void;
    onOpenChange: (o: boolean) => void;
  }) => (
    <div data-testid="tag-form-stub">
      editing: {JSON.stringify((props.editingTag as { name?: string } | null)?.name ?? null)}
      <button
        onClick={() => {
          props.onTagCreated({
            tag: 200,
            name: "comics 2",
            guild_id: BigInt("281648235557421056"),
            channel_id: BigInt("1109032560471842826"),
            crosspost_channels: [],
            crosspost_servers: [],
            current_num: null,
            colour: null,
            end_message: null,
            end_message_latest_ids: [],
            end_message_replace: false,
            end_message_role_ids: [],
            end_message_ping: false,
            end_message_self_assign: false,
            persistent: true,
          } as Tag);
          props.onOpenChange(false);
        }}
      >
        fire-create
      </button>
      <button
        onClick={() => {
          props.onTagUpdated?.({ tag: 57722, name: "Best of 2026 (edited)" });
          props.onOpenChange(false);
        }}
      >
        fire-update
      </button>
      <button onClick={() => props.onOpenChange(false)}>fire-cancel</button>
    </div>
  ),
}));

import { toast } from "sonner";
import { getTags } from "@/api/polls/tags";
import { TagProvider } from "@/contexts/TagContext";
import { TagsDialog } from "./tagsDialog";
import type { Tag } from "@/types/jocasta";

globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

function makeExistingTag(): Tag {
  return {
    tag: 57722,
    name: "Best of 2026",
    guild_id: BigInt("281648235557421056"),
    channel_id: BigInt("1109032560471842826"),
    crosspost_channels: [],
    crosspost_servers: [],
    current_num: 12,
    colour: 15344425,
    end_message: "Click below!",
    end_message_latest_ids: [],
    end_message_replace: false,
    end_message_role_ids: [BigInt("1001366301954015282")],
    end_message_ping: true,
    end_message_self_assign: true,
    persistent: true,
  };
}

function makeExtraTag(overrides: Partial<Tag>): Tag {
  return { ...makeExistingTag(), tag: 57723, ...overrides };
}

function renderTagsDialog(open = true) {
  const onOpenChange = vi.fn();
  render(
    <Theme>
      <TagProvider>
        <TagsDialog open={open} onOpenChange={onOpenChange} />
      </TagProvider>
    </Theme>
  );
  return { onOpenChange };
}

beforeEach(() => {
  vi.mocked(getTags).mockResolvedValue([makeExistingTag()]);
  vi.mocked(toast.success).mockClear();
});

describe("TagsDialog", () => {
  it("renders existing tags with channel names and the count in the title", async () => {
    renderTagsDialog();
    expect(await screen.findByText("Best of 2026")).toBeInTheDocument();
    expect(screen.getByText("#tagging")).toBeInTheDocument();
    expect(screen.getByText("Tags (1)")).toBeInTheDocument();
  });

  it("shows the empty state when there are no tags", async () => {
    vi.mocked(getTags).mockResolvedValue([]);
    renderTagsDialog();
    expect(
      await screen.findByText("No tags yet — create one to categorise polls.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create new tag/i })).toBeInTheDocument();
  });

  it("shows a muted fallback for unknown channels", async () => {
    const unknownChannelTag = { ...makeExistingTag(), channel_id: BigInt("999") };
    vi.mocked(getTags).mockResolvedValue([unknownChannelTag]);
    renderTagsDialog();
    await screen.findByText("Best of 2026");
    expect(screen.getByText("unknown channel")).toBeInTheDocument();
  });

  it("opens the form for the selected tag", async () => {
    renderTagsDialog();
    fireEvent.click(await screen.findByText("Best of 2026"));
    expect(screen.getByTestId("tag-form-stub")).toBeInTheDocument();
    expect(screen.getByText(/editing: "Best of 2026"/)).toBeInTheDocument();
  });

  it("tag rows are buttons with accessible names and an inert pencil glyph", async () => {
    renderTagsDialog();
    const row = (await screen.findByText("Best of 2026")).closest("div");
    expect(row).not.toBeNull();
    expect(row).toHaveAttribute("role", "button");
    expect(row).toHaveAttribute("aria-label", "Edit tag Best of 2026");
    expect(row).toHaveAttribute("tabindex", "0");
    expect(row?.querySelector("button")).toBeNull();
    expect(row?.querySelector('[role="button"]')).toBeNull();
  });

  it("opens the form when Enter is pressed on a tag row", async () => {
    renderTagsDialog();
    const row = (await screen.findByText("Best of 2026")).closest("div");
    expect(fireEvent.keyDown(row as HTMLElement, { key: "Enter" })).toBe(
      false
    );
    expect(screen.getByTestId("tag-form-stub")).toBeInTheDocument();
    expect(screen.getByText(/editing: "Best of 2026"/)).toBeInTheDocument();
  });

  it("opens the form when Space is pressed on a tag row", async () => {
    renderTagsDialog();
    const row = (await screen.findByText("Best of 2026")).closest("div");
    expect(fireEvent.keyDown(row as HTMLElement, { key: " " })).toBe(
      false
    );
    expect(screen.getByTestId("tag-form-stub")).toBeInTheDocument();
    expect(screen.getByText(/editing: "Best of 2026"/)).toBeInTheDocument();
  });

  it("opens the form in create mode from the footer button", async () => {
    renderTagsDialog();
    await screen.findByText("Best of 2026");
    fireEvent.click(screen.getByRole("button", { name: /create new tag/i }));
    expect(screen.getByTestId("tag-form-stub")).toBeInTheDocument();
    expect(screen.getByText("editing: null")).toBeInTheDocument();
  });

  it("create toasts and returns to the list", async () => {
    renderTagsDialog();
    await screen.findByText("Best of 2026");
    fireEvent.click(screen.getByRole("button", { name: /create new tag/i }));
    fireEvent.click(screen.getByText("fire-create"));
    expect(screen.queryByTestId("tag-form-stub")).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Tag created");
    expect(screen.getByText("Tags (1)")).toBeInTheDocument();
  });

  it("update toasts and returns to the list", async () => {
    renderTagsDialog();
    fireEvent.click(await screen.findByText("Best of 2026"));
    fireEvent.click(screen.getByText("fire-update"));
    expect(screen.queryByTestId("tag-form-stub")).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Tag updated");
  });

  it("cancel in the form view returns to the list without closing the dialog", async () => {
    const { onOpenChange } = renderTagsDialog();
    fireEvent.click(await screen.findByText("Best of 2026"));
    fireEvent.click(screen.getByText("fire-cancel"));
    expect(screen.queryByTestId("tag-form-stub")).not.toBeInTheDocument();
    expect(screen.getByText("Tags (1)")).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("defaults the sort to Most polls and orders rows by poll_count desc", async () => {
    vi.mocked(getTags).mockResolvedValue([
      { ...makeExistingTag(), poll_count: 1 },
      makeExtraTag({ name: "Most Polled", poll_count: 3 }),
    ]);
    renderTagsDialog();
    await screen.findByText("Best of 2026");
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveTextContent("Most polls");
    expect(trigger.querySelector(".lucide-arrow-up-down")).toBeInTheDocument();
    const content = screen.getByTestId("dialog-content").textContent ?? "";
    expect(content.indexOf("Most Polled")).toBeLessThan(
      content.indexOf("Best of 2026")
    );
  });

  it("shows (n polls) counts on server rows", async () => {
    vi.mocked(getTags).mockResolvedValue([
      { ...makeExistingTag(), poll_count: 1 },
      makeExtraTag({ name: "Most Polled", poll_count: 3 }),
    ]);
    renderTagsDialog();
    expect(await screen.findByText("(3 polls)")).toBeInTheDocument();
    expect(screen.getByText("(1 poll)")).toBeInTheDocument();
  });

  it("hides the count when poll_count is undefined", async () => {
    vi.mocked(getTags).mockResolvedValue([
      { ...makeExistingTag(), poll_count: 3 },
      makeExtraTag({ name: "No Stats Tag" }),
    ]);
    renderTagsDialog();
    expect(await screen.findByText("No Stats Tag")).toHaveTextContent(
      "No Stats Tag"
    );
    expect(screen.getByText("Best of 2026")).toHaveTextContent(
      "Best of 2026"
    );
    expect(await screen.findByText("(3 polls)")).toBeInTheDocument();
    expect(
      screen.getByText("No Stats Tag").closest("div")
    ).not.toHaveTextContent("poll");
  });
});
