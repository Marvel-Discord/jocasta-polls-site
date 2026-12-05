import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";
import type { Poll, DiscordUserProfile } from "@/types/jocasta";
import config from "@/app/config/config";
import { Choices } from "@/components/polls/forms/choices";

const { authState, pushMock, postVoteMock } = vi.hoisted(() => ({
  authState: {
    user: null as import("@/types/jocasta").DiscordUserProfile | null,
  },
  pushMock: vi.fn(),
  postVoteMock: vi.fn(),
}));

vi.mock("@/contexts/AuthProvider", () => ({
  useAuthContext: () => authState,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/api/polls/votes", () => ({
  postVote: postVoteMock,
}));

vi.mock("@/contexts/ChannelsContext", () => ({
  useChannels: () => ({
    channels: [],
    getChannelName: () => undefined,
    loading: false,
    error: null,
  }),
}));

globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  (class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver);

const loggedInUser: DiscordUserProfile = {
  id: "111",
  username: "voter",
  isManager: false,
  guilds: [{ id: "999", name: "Elsewhere" }],
};

const memberUser: DiscordUserProfile = {
  id: "111",
  username: "voter",
  isManager: false,
  guilds: [{ id: "1", name: "Marvel" }],
};

function basePoll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 1,
    question: "Best hero?",
    published: true,
    active: true,
    guild_id: BigInt(1),
    choices: ["Iron Man", "Thor"],
    votes: [0, 0],
    total_votes: 0,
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

const trackMock = vi.fn();

function renderChoices() {
  return render(
    <Theme>
      <Choices poll={basePoll()} />
    </Theme>
  );
}

describe("Choices blocked-vote analytics", () => {
  beforeEach(() => {
    trackMock.mockReset();
    pushMock.mockReset();
    postVoteMock.mockReset();
    window.umami = { track: trackMock };
  });

  afterEach(() => {
    delete window.umami;
  });

  it("tracks vote_blocked with reason anonymous and sign_in_click for an anonymous user", async () => {
    authState.user = null;
    renderChoices();

    fireEvent.click(screen.getByText("Iron Man"));

    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_blocked", {
      reason: "anonymous",
    });
    expect(await screen.findByText("Sign In Required")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));

    expect(trackMock).toHaveBeenCalledTimes(2);
    expect(trackMock).toHaveBeenLastCalledWith("sign_in_click");
    expect(pushMock).toHaveBeenCalledWith(`${config.apiUrlPolls}/auth`);
  });

  it("tracks vote_blocked with reason not_in_server and join_server_click for a non-member user", async () => {
    authState.user = loggedInUser;
    renderChoices();

    fireEvent.click(screen.getByText("Thor"));

    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("vote_blocked", {
      reason: "not_in_server",
    });
    expect(await screen.findByText("Not In Server")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Join Server"));

    expect(trackMock).toHaveBeenCalledTimes(2);
    expect(trackMock).toHaveBeenLastCalledWith("join_server_click");
  });

  it("tracks no blocked-vote event for a member user clicking a choice", () => {
    authState.user = memberUser;
    renderChoices();

    fireEvent.click(screen.getByText("Iron Man"));

    expect(trackMock).not.toHaveBeenCalled();
  });
});
