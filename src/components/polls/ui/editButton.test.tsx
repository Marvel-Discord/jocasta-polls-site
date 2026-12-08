import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";

vi.mock("@/contexts/EditContext", () => ({
  useEditContext: () => ({
    editModeEnabled: true,
    setEditModeEnabled: vi.fn(),
    validationResult: null,
    hasChanges: false,
    canSave: false,
    changesSummary: "",
    isSaving: false,
    saveEditedPolls: vi.fn(),
  }),
}));
vi.mock("@/contexts/TagContext", () => ({
  useTagContext: () => ({
    tags: {},
    tagsOrder: [],
    pendingTags: [{ tag: -1, name: "pending tag" }],
    addPendingTag: vi.fn(),
    updatePendingTag: vi.fn(),
    clearPendingTags: vi.fn(),
    createNewTag: vi.fn(),
    updateExistingTag: vi.fn(),
    isSaving: false,
  }),
}));
vi.mock("@/utils/isMobile", () => ({ useIsMobile: () => false }));
let tagsDialogProps: { open: boolean; onOpenChange: (o: boolean) => void };
vi.mock("./tagsDialog", () => ({
  TagsDialog: (props: { open: boolean; onOpenChange: (o: boolean) => void }) => {
    tagsDialogProps = props;
    return props.open ? <div data-testid="tags-dialog-stub" /> : null;
  },
}));

import EditButton from "./editButton";

globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

function renderEditButton() {
  return render(
    <Theme>
      <EditButton editModeEnabled setEditModeEnabled={vi.fn()} />
    </Theme>
  );
}

describe("EditButton panel (edit mode)", () => {
  it("renders the View & edit tags button instead of the inline tag cards", () => {
    renderEditButton();
    expect(
      screen.getByRole("button", { name: /view & edit tags/i })
    ).toBeInTheDocument();
    expect(screen.queryByText("Tags to create")).not.toBeInTheDocument();
    expect(screen.queryByText("pending tag")).not.toBeInTheDocument();
  });

  it("opens the TagsDialog when View & edit tags is clicked", () => {
    renderEditButton();
    expect(screen.queryByTestId("tags-dialog-stub")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /view & edit tags/i }));
    expect(tagsDialogProps.open).toBe(true);
    expect(screen.getByTestId("tags-dialog-stub")).toBeInTheDocument();
  });
});
