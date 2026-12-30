import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SiteNav from "@/components/site-nav";

vi.mock("next/link", () => ({
  default: () => {
    throw new Error("SiteNav must use native anchors");
  },
}));

describe("SiteNav", () => {
  it("renders Home, Gallery, and Polls in order with the configured base", () => {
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
    const home = screen.getByRole("link", { name: "Home" });
    const gallery = screen.getByRole("link", { name: "Gallery" });
    const polls = screen.getByRole("link", { name: "Polls" });
    expect(home).toHaveAttribute("href", "https://marvel.example");
    expect(gallery).toHaveAttribute("href", "https://marvel.example/gallery");
    expect(polls).toHaveAttribute("href", "/");
    expect(polls).toHaveAttribute("aria-current", "page");
    expect(home).not.toHaveAttribute("aria-current");
    expect(gallery).not.toHaveAttribute("aria-current");
    for (const separator of screen.getAllByText("|")) {
      expect(separator).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("renders only Polls with no separators when no base URL is configured", () => {
    render(<SiteNav />);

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
  });
});
