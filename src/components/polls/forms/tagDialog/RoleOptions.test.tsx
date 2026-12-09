import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { TagOptions } from "./RoleOptions";

// Radix Themes <Text> renders fine standalone, but mocking keeps the test
// independent of theme-provider requirements. The other exports (Flex,
// Checkbox, Dialog, ...) must stay real for ./styles, which wraps them in
// styled() at module evaluation time.
vi.mock("@radix-ui/themes", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@radix-ui/themes")>();
  return {
    ...actual,
    Text: (props: { children: React.ReactNode }) => (
      <span>{props.children}</span>
    ),
  };
});

function renderOptions(overrides: Record<string, unknown> = {}) {
  const props = {
    endMessageRoleIds: ["1001366301954015282"],
    endMessagePing: false,
    endMessageSelfAssign: false,
    endMessageReplace: false,
    persistent: true,
    onEndMessagePingChange: vi.fn(),
    onEndMessageSelfAssignChange: vi.fn(),
    onEndMessageReplaceChange: vi.fn(),
    onPersistentChange: vi.fn(),
    ...overrides,
  };
  render(<TagOptions {...props} />);
  return props;
}

describe("TagOptions", () => {
  it("renders the end_message_replace and persistent labels distinctly", () => {
    renderOptions();
    expect(
      screen.getByText("Delete previous end messages when a new one is sent")
    ).toBeTruthy();
    expect(
      screen.getByText("Polls in this tag never end (always counted as live)")
    ).toBeTruthy();
  });

  it("checks the persistent box from props and reports unchecked on toggle", () => {
    const props = renderOptions();
    const boxes = screen.getAllByRole("checkbox");
    // order: ping, self-assign, end_message_replace, persistent
    expect(boxes[3]).not.toHaveProperty("checked"); // Radix uses aria-checked
    expect(boxes[3].getAttribute("aria-checked")).toBe("true");
    fireEvent.click(boxes[3]);
    expect(props.onPersistentChange).toHaveBeenCalledWith(false);
  });

  it("reports end_message_replace toggles on its own checkbox", () => {
    const props = renderOptions();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes[2].getAttribute("aria-checked")).toBe("false");
    fireEvent.click(boxes[2]);
    expect(props.onEndMessageReplaceChange).toHaveBeenCalledWith(true);
    expect(props.onPersistentChange).not.toHaveBeenCalled();
  });
});
