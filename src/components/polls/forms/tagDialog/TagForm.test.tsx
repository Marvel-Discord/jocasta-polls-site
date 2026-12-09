import { describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { Theme, Dialog } from "@radix-ui/themes";

vi.mock("@/api/polls/tags", () => ({
  getTags: vi.fn().mockResolvedValue([]),
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("../channelSelect", () => ({
  ChannelSelect: ({ onValueChange }: { onValueChange: (v: string) => void }) => (
    <button
      data-testid="channel-select"
      onClick={() => onValueChange("1109032560471842826")}
    >
      channel
    </button>
  ),
}));
vi.mock("../roleSelect", () => ({
  RoleSelect: () => <div data-testid="role-select" />,
}));
vi.mock("../endMessageSelect", () => ({
  EndMessageSelect: () => <div data-testid="end-message-select" />,
}));

import { TagProvider } from "@/contexts/TagContext";
import { createTag } from "@/api/polls/tags";
import { TagForm } from "./TagForm";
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

function renderTagForm(props: Partial<React.ComponentProps<typeof TagForm>> = {}) {
  return render(
    <Theme>
      <TagProvider>
        <Dialog.Root open onOpenChange={() => {}}>
          <Dialog.Content>
            <TagForm
              editingTag={null}
              onTagCreated={vi.fn()}
              onOpenChange={() => {}}
              {...props}
            />
          </Dialog.Content>
        </Dialog.Root>
      </TagProvider>
    </Theme>
  );
}

describe("TagForm", () => {
  it("shows the create title and a disabled submit when no editingTag", () => {
    renderTagForm();
    expect(
      screen.getByRole("heading", { name: "Create Tag" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create Tag" })).toBeDisabled();
  });

  it("shows the edit title and an enabled submit when editing an existing tag", () => {
    renderTagForm({ editingTag: makeExistingTag() });
    expect(screen.getByText("Edit Tag")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled();
  });

  it("renders a back button that calls onBack when provided", () => {
    const onBack = vi.fn();
    renderTagForm({ onBack });
    fireEvent.click(screen.getByRole("button", { name: /back to tags/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("renders no back button when onBack is not provided", () => {
    renderTagForm();
    expect(
      screen.queryByRole("button", { name: /back to tags/i })
    ).not.toBeInTheDocument();
  });

  it("create submit opens a confirmation; cancel keeps the form", () => {
    const onTagCreated = vi.fn();
    renderTagForm({ onTagCreated });
    fireEvent.change(screen.getByPlaceholderText("Enter tag name"), {
      target: { value: "confirm me" },
    });
    fireEvent.click(screen.getByTestId("channel-select"));
    fireEvent.click(screen.getByRole("button", { name: "Create Tag" }));

    const dialog = screen.getByRole("alertdialog");
    expect(
      within(dialog).getByText("Tags can't be deleted once created.")
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onTagCreated).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("confirming the dialog creates the tag", async () => {
    const onTagCreated = vi.fn();
    const onOpenChange = vi.fn();
    const serverTag = { ...makeExistingTag(), tag: 42, name: "confirmed tag" };
    vi.mocked(createTag).mockResolvedValueOnce(serverTag);
    renderTagForm({ onTagCreated, onOpenChange });
    fireEvent.change(screen.getByPlaceholderText("Enter tag name"), {
      target: { value: "confirmed tag" },
    });
    fireEvent.click(screen.getByTestId("channel-select"));
    fireEvent.click(screen.getByRole("button", { name: "Create Tag" }));

    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create Tag" }));

    await waitFor(() => expect(onTagCreated).toHaveBeenCalledTimes(1));
    expect(createTag).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(createTag).mock.calls[0][0] as Record<
      string,
      unknown
    >;
    expect(payload).toMatchObject({ name: "confirmed tag" });
    expect(payload.tag).toBeUndefined();
    expect(onTagCreated.mock.calls[0][0].tag).toBe(42);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("create failure keeps the form open with the error", async () => {
    const onTagCreated = vi.fn();
    vi.mocked(createTag).mockRejectedValueOnce(new Error("nope"));
    renderTagForm({ onTagCreated });
    fireEvent.change(screen.getByPlaceholderText("Enter tag name"), {
      target: { value: "confirmed tag" },
    });
    fireEvent.click(screen.getByTestId("channel-select"));
    fireEvent.click(screen.getByRole("button", { name: "Create Tag" }));

    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create Tag" }));

    expect(await screen.findByText("nope")).toBeInTheDocument();
    expect(onTagCreated).not.toHaveBeenCalled();
  });

  it("Enter key in the create form opens the confirmation too", () => {
    const onTagCreated = vi.fn();
    renderTagForm({ onTagCreated });
    fireEvent.change(screen.getByPlaceholderText("Enter tag name"), {
      target: { value: "enter key tag" },
    });
    fireEvent.click(screen.getByTestId("channel-select"));
    fireEvent.keyDown(screen.getByPlaceholderText("Enter tag name"), {
      key: "Enter",
    });

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(onTagCreated).not.toHaveBeenCalled();
  });

  it("editing an existing tag never asks for confirmation", () => {
    renderTagForm({ editingTag: makeExistingTag() });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
