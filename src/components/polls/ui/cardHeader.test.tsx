import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";

vi.mock("@/contexts/TagContext", () => ({
  useTagContext: () => ({
    tags: {},
    tagsOrder: [],
    pendingTags: [],
    addPendingTag: vi.fn(),
    updatePendingTag: vi.fn(),
    clearPendingTags: vi.fn(),
    createNewTag: vi.fn(),
    updateExistingTag: vi.fn(),
    isSaving: false,
  }),
}));
vi.mock("@/utils/isMobile", () => ({ useIsMobile: () => false }));
vi.mock("../forms/datePicker", () => ({
  __esModule: true,
  default: () => <div data-testid="date-picker" />,
}));

import { PollCardHeader } from "./cardHeader";
import type { Poll, PollInfo } from "@/types/jocasta";

globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

const poll: Poll = {
  id: 42,
  question: "Smoke test poll",
  published: false,
  active: false,
  guild_id: BigInt("281648235557421056"),
  choices: ["a", "b"],
  votes: null,
  total_votes: 0,
  start_time: null,
  end_time: null,
  num: null,
  message_id: null,
  crosspost_message_ids: [],
  tag: 0,
  image: null,
  description: null,
  thread_question: null,
  show_question: true,
  show_options: true,
  show_voting: true,
  fallback: false,
};

const guild: PollInfo = {
  guild_id: BigInt("281648235557421056"),
  fallback_channel_id: BigInt("1109032560471842826"),
} as PollInfo;

describe("PollCardHeader (editable, unpublished, no tag)", () => {
  it("renders the tag select without any create dialog", () => {
    render(
      <Theme>
        <PollCardHeader
          poll={poll}
          tag={undefined}
          setTag={vi.fn()}
          guild={guild}
          editable
        />
      </Theme>
    );
    expect(screen.getByText("Select tag")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
