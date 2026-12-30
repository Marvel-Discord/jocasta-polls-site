import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SiteNav from "@/components/site-nav";

vi.mock("next/link", () => ({
  default: () => {
    throw new Error("SiteNav must use native anchors");
  },
}));

describe("SiteNav", () => {
  it("links Home and Gallery to the configured Marvel base and Polls to root", () => {
    render(<SiteNav marvelBaseUrl="https://marvel.example" />);

    const nav = screen.getByRole("navigation", { name: "Site links" });
    expect(Array.from(nav.children).map((child) => child.textContent)).toEqual([
      "Home",
      "|",
      "Gallery",
      "|",
      "Polls",
    ]);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Home",
      "Gallery",
      "Polls",
    ]);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "https://marvel.example"
    );
    expect(screen.getByRole("link", { name: "Gallery" })).toHaveAttribute(
      "href",
      "https://marvel.example/gallery"
    );
    expect(screen.getByRole("link", { name: "Polls" })).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("marks only Polls as the current page", () => {
    render(<SiteNav marvelBaseUrl="https://marvel.example" />);

    expect(screen.getByRole("link", { name: "Polls" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute(
      "aria-current"
    );
    expect(screen.getByRole("link", { name: "Gallery" })).not.toHaveAttribute(
      "aria-current"
    );
  });

  it("keeps separators decorative", () => {
    render(<SiteNav marvelBaseUrl="https://marvel.example" />);

    for (const separator of screen.getAllByText("|")) {
      expect(separator).toHaveAttribute("aria-hidden", "true");
    }
  });

  it.each([undefined, ""])(
    "renders only Polls with no separators when no base URL is configured (%s)",
    (marvelBaseUrl) => {
      render(<SiteNav marvelBaseUrl={marvelBaseUrl} />);

      const nav = screen.getByRole("navigation", { name: "Site links" });
      expect(
        within(nav)
          .getAllByRole("link")
          .map((link) => link.textContent)
      ).toEqual(["Polls"]);
      expect(screen.getByRole("link", { name: "Polls" })).toHaveAttribute(
        "href",
        "/"
      );
      expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
      expect(screen.queryByRole("link", { name: "Gallery" })).toBeNull();
      expect(screen.queryAllByText("|")).toHaveLength(0);
    }
  );
});
