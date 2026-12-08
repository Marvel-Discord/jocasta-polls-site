import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Theme } from "@radix-ui/themes";
import type { Poll, PollInfo } from "@/types/jocasta";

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

globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

const writeTextMock = vi.fn();

function stubClipboard() {
  Object.defineProperty(window.navigator, "clipboard", {
    value: { writeText: writeTextMock },
    configurable: true,
  });
}

function restoreClipboard() {
  Reflect.deleteProperty(window.navigator, "clipboard");
}

// --- origin/main (PR #25): share button ---

const guild: PollInfo = {
  guild_id: BigInt(1),
  default_channel_id: BigInt(2),
  manage_channel_id: [],
  manager_role_id: [],
  default_colour: null,
  fallback_channel_id: null,
};

function basePoll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 31372,
    question: "Best hero?",
    published: true,
    active: true,
    guild_id: BigInt(1),
    choices: ["Iron Man", "Thor"],
    votes: null,
    total_votes: 3,
    start_time: new Date("2026-08-01T12:00:00Z"),
    end_time: null,
    num: null,
    message_id: null,
    crosspost_message_ids: [],
    tag: 5,
    image: null,
    description: null,
    thread_question: null,
    show_question: true,
    show_options: true,
    show_voting: true,
    fallback: false,
    ...overrides,
  };
}

describe("PollCardHeader share button", () => {
  beforeEach(() => {
    writeTextMock.mockReset();
    writeTextMock.mockResolvedValue(undefined);
    stubClipboard();
  });

  afterEach(() => {
    restoreClipboard();
  });

  it("copies the poll app URL to the clipboard and shows the copied state", async () => {
    render(
      <Theme>
        <PollCardHeader poll={basePoll()} guild={guild} />
      </Theme>
    );

    const shareButton = screen.getByRole("button", {
      name: "Copy poll link",
    });
    expect(
      shareButton.querySelector("svg.lucide-share-2")
    ).toBeInTheDocument();

    fireEvent.click(shareButton);

    await waitFor(() =>
      expect(writeTextMock).toHaveBeenCalledWith(
        "https://polls.marvelcord.com/?type=id&search=31372"
      )
    );
    await waitFor(() =>
      expect(shareButton.querySelector("svg.lucide-check")).toBeInTheDocument()
    );
  });

  it("does not render a share button for unpublished polls", () => {
    render(
      <Theme>
        <PollCardHeader poll={basePoll({ published: false })} guild={guild} />
      </Theme>
    );

    expect(
      screen.queryByRole("button", { name: "Copy poll link" })
    ).not.toBeInTheDocument();
  });
});

// --- feat/tag-editing (PR #24): tag select is creation-free ---

describe("PollCardHeader (editable, unpublished, no tag)", () => {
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
