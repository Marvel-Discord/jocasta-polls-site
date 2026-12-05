import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePollSearch } from "@/hooks/usePollSearch";
import { PollSearchType } from "@/utils";

const mockReplace = vi.fn();
let mockUrlSearchParams: URLSearchParams;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => mockUrlSearchParams,
}));

function setUrlParams(params: Record<string, string> = {}) {
  mockUrlSearchParams = new URLSearchParams(params);
}

function lastWrittenParams(): URLSearchParams {
  const calls = mockReplace.mock.calls;
  const url = calls[calls.length - 1][0] as string;
  return new URLSearchParams(String(url).replace(/^\?/, ""));
}

beforeEach(() => {
  mockReplace.mockClear();
  setUrlParams();
});

describe("usePollSearch id: prefix handling", () => {
  it("strips an id: prefix from the URL search param on init in ID mode", () => {
    setUrlParams({ type: "id", search: "id: 31372" });
    const { result } = renderHook(() => usePollSearch());
    expect(result.current.searchValue).toBe("31372");
    expect(result.current.searchType).toBe(PollSearchType.ID);
  });

  it("strips a case-insensitive, unspaced id: prefix on init in ID mode", () => {
    setUrlParams({ type: "id", search: "ID:31372" });
    const { result } = renderHook(() => usePollSearch());
    expect(result.current.searchValue).toBe("31372");
  });

  it("keeps the URL search param verbatim on init in SEARCH mode", () => {
    setUrlParams({ search: "id: 31372" });
    const { result } = renderHook(() => usePollSearch());
    expect(result.current.searchValue).toBe("id: 31372");
    expect(result.current.searchType).toBe(PollSearchType.SEARCH);
  });

  it("keeps a bare numeric search param unchanged on init in ID mode", () => {
    setUrlParams({ type: "id", search: "31372" });
    const { result } = renderHook(() => usePollSearch());
    expect(result.current.searchValue).toBe("31372");
  });

  it("strips a leading id: prefix from handleSearch in ID mode", () => {
    setUrlParams({ type: "id", search: "31372" });
    const { result } = renderHook(() => usePollSearch());
    act(() => result.current.handleSearch("id: 31372"));
    expect(result.current.searchValue).toBe("31372");
    expect(result.current.searchType).toBe(PollSearchType.ID);
  });

  it("switches to ID mode when handleSearch receives an id:-prefixed value", () => {
    const { result } = renderHook(() => usePollSearch());
    act(() => result.current.handleSearch("id: 31372"));
    expect(result.current.searchValue).toBe("31372");
    expect(result.current.searchType).toBe(PollSearchType.ID);
  });

  it("writes the id: prefix exactly once to the URL in ID mode", () => {
    const { result } = renderHook(() => usePollSearch());
    act(() => result.current.handleSearch("id: 31372", PollSearchType.ID));
    expect(lastWrittenParams().get("search")).toBe("id: 31372");
    expect(lastWrittenParams().get("type")).toBe("id");
  });

  it("does not double the prefix across a URL round trip", () => {
    setUrlParams({ type: "id", search: "id: 31372" });
    const { result } = renderHook(() => usePollSearch());
    act(() =>
      result.current.handleSearch(
        result.current.searchValue,
        PollSearchType.ID
      )
    );
    expect(lastWrittenParams().get("search")).toBe("id: 31372");
  });

  it("leaves non-prefixed ID searches unchanged", () => {
    const { result } = renderHook(() => usePollSearch());
    act(() => result.current.handleSearch("31372", PollSearchType.ID));
    expect(result.current.searchValue).toBe("31372");
    expect(lastWrittenParams().get("search")).toBe("id: 31372");
    expect(lastWrittenParams().get("type")).toBe("id");
  });

  it("leaves plain text searches unchanged", () => {
    const { result } = renderHook(() => usePollSearch());
    act(() => result.current.handleSearch("thor", PollSearchType.SEARCH));
    expect(result.current.searchValue).toBe("thor");
    expect(result.current.searchType).toBe(PollSearchType.SEARCH);
    expect(lastWrittenParams().get("search")).toBe("thor");
    expect(lastWrittenParams().get("type")).toBeNull();
  });
});
