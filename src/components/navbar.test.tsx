import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Navbar from "@/components/navbar";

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
});
