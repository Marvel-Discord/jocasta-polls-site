import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Navbar from "@/components/navbar";

const originalInnerWidth = window.innerWidth;

afterEach(() => {
  window.innerWidth = originalInnerWidth;
});

vi.mock("next/link", () => ({
  default: () => {
    throw new Error("Navbar brand must use a native anchor");
  },
}));

describe("Navbar", () => {
  it("renders the brand as a native anchor to plain root", () => {
    render(<Navbar />);

    const brand = screen.getByRole("link", { name: /Marvel Discord/i });
    expect(brand).toHaveAttribute("href", "/");
    expect(brand.tagName).toBe("A");
  });

  it("renders the configured site nav below the brand in the same centered column", () => {
    render(<Navbar marvelBaseUrl="https://marvel.example" />);

    const brand = screen.getByRole("link", { name: /Marvel Discord/i });
    const nav = screen.getByRole("navigation", { name: "Site links" });

    expect(screen.getAllByRole("navigation", { name: "Site links" })).toHaveLength(1);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(brand.parentElement).toBe(nav.parentElement);
    expect(
      brand.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "https://marvel.example"
    );
    expect(screen.getByRole("link", { name: "Gallery" })).toHaveAttribute(
      "href",
      "https://marvel.example/gallery"
    );
    expect(screen.getByRole("link", { name: "Polls" })).toHaveAttribute("href", "/");
  });

  it("does not invent Marvel links when the base URL is absent", () => {
    render(<Navbar />);

    const nav = screen.getByRole("navigation", { name: "Site links" });
    expect(screen.getByRole("link", { name: "Polls" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Gallery" })).toBeNull();
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Polls",
    ]);
    expect(screen.queryAllByText("|")).toHaveLength(0);
  });

  it("hides brand text on mobile while keeping the logo, site nav, and profile", async () => {
    window.innerWidth = 500;

    render(
      <Navbar
        rightComponent={<div data-testid="profile" />}
        marvelBaseUrl="https://marvel.example"
      />
    );

    const brand = screen.getByRole("link", { name: /Marvel Discord/i });
    await waitFor(() => {
      expect(brand.textContent).not.toMatch(/Marvel Discord/i);
    });
    expect(screen.getByAltText("Marvel Discord Logo")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Site links" })).toBeInTheDocument();
    expect(screen.getByTestId("profile")).toBeInTheDocument();
  });
});
