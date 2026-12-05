import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { DiscordUserProfile } from "@/types/jocasta";
import { AuthProvider } from "@/contexts/AuthProvider";

const { getUserMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
}));

vi.mock("@/api/polls/auth", () => ({
  getUser: getUserMock,
  signOut: vi.fn(),
}));

const trackMock = vi.fn();

const user: DiscordUserProfile = {
  id: "111",
  username: "voter",
  isManager: false,
  guilds: [{ id: "1", name: "Marvel" }],
};

function renderProvider() {
  return render(
    <AuthProvider>
      <div>child</div>
    </AuthProvider>
  );
}

describe("AuthProvider login_return analytics", () => {
  beforeEach(() => {
    getUserMock.mockReset();
    trackMock.mockReset();
    window.umami = { track: trackMock };
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.umami;
  });

  it("tracks login_return once when the auth flow returns a logged-in user", async () => {
    getUserMock.mockResolvedValue(user);

    renderProvider();

    await waitFor(() => expect(getUserMock).toHaveBeenCalledTimes(1));
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("login_return");
    expect(sessionStorage.getItem("umami_login_return")).not.toBeNull();
  });

  it("does not track login_return again within the same browser session", async () => {
    getUserMock.mockResolvedValue(user);

    const first = renderProvider();
    await waitFor(() => expect(trackMock).toHaveBeenCalledTimes(1));
    first.unmount();

    renderProvider();
    await waitFor(() => expect(getUserMock).toHaveBeenCalledTimes(2));
    expect(trackMock).toHaveBeenCalledTimes(1);
  });

  it("does not track login_return when the user resolves anonymous", async () => {
    getUserMock.mockResolvedValue(null);

    renderProvider();

    await waitFor(() => expect(getUserMock).toHaveBeenCalledTimes(1));
    expect(trackMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("umami_login_return")).toBeNull();
  });

  it("still tracks login_return when sessionStorage is unavailable", async () => {
    getUserMock.mockResolvedValue(user);
    vi.spyOn(sessionStorage, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    renderProvider();

    await waitFor(() => expect(trackMock).toHaveBeenCalledTimes(1));
    expect(trackMock).toHaveBeenCalledWith("login_return");
  });
});
