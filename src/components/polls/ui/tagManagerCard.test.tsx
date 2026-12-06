import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/api/polls/tags", () => ({
  getTags: vi.fn().mockResolvedValue([
    {
      tag: 1,
      name: "comics",
      guild_id: BigInt("1"),
      channel_id: BigInt("2"),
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
    },
  ]),
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));

let dialogProps: Record<string, unknown> = {};
vi.mock("../forms/tagDialog", () => ({
  TagDialog: (props: Record<string, unknown>) => {
    dialogProps = props;
    return (
      <div data-testid="tag-dialog" data-open={props.open ? "true" : "false"} />
    );
  },
}));

import { TagProvider } from "@/contexts/TagContext";
import { TagManagerCard } from "./tagManagerCard";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <TagProvider>{children}</TagProvider>
);

describe("TagManagerCard", () => {
  it("lists all tags and opens the dialog on an edit pencil", async () => {
    render(<TagManagerCard />, { wrapper });
    expect(await screen.findByText("comics")).toBeTruthy();

    const editButtons = screen.getAllByRole("button", { hidden: true });
    const pencil = editButtons.find((b) => b.closest("div") !== null);
    fireEvent.click(screen.getAllByRole("button")[0]);

    expect(dialogProps["open"]).toBe(true);
    expect((dialogProps["editingTag"] as { tag: number }).tag).toBe(1);
  });
});
