import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";
import type { Poll, PollInfo } from "@/types/jocasta";
import { PollCardHeader } from "@/components/polls/ui/cardHeader";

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
