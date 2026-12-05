import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Theme } from "@radix-ui/themes";
import ProfileContainer from "@/components/polls/ui/profileButton";

const { authState } = vi.hoisted(() => ({
  authState: {
    user: null as import("@/types/jocasta").DiscordUserProfile | null,
    loading: false,
  },
}));

vi.mock("@/contexts/AuthProvider", () => ({
  useAuthContext: () => authState,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    onClick,
    children,
  }: {
    href: string;
    onClick?: () => void;
    children: React.ReactNode;
  }) => (
    <a href={href} onClick={onClick}>
      {children}
    </a>
  ),
}));

const trackMock = vi.fn();

describe("ProfileButton sign_in_click analytics", () => {
  beforeEach(() => {
    trackMock.mockReset();
    window.umami = { track: trackMock };
  });

  afterEach(() => {
    delete window.umami;
  });

  it("tracks sign_in_click when an anonymous user clicks the sign-in link", () => {
    authState.user = null;

    render(
      <Theme>
        <ProfileContainer />
      </Theme>
    );

    fireEvent.click(
      screen.getByRole("button", { name: /sign in with discord/i })
    );

    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("sign_in_click");
  });
});
