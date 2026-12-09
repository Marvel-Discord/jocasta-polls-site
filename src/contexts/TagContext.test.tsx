import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

vi.mock("@/api/polls/tags", () => ({
  getTags: vi.fn().mockResolvedValue([]),
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));

import { createTag, updateTag } from "@/api/polls/tags";
import { TagContext, TagProvider, useTagContext } from "@/contexts/TagContext";
import type { Tag } from "@/types/jocasta";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <TagProvider>{children}</TagProvider>
);

function makeTag(): Tag {
  return {
    tag: 57722,
    name: "Best of 2026",
    guild_id: BigInt("281648235557421056"),
    channel_id: BigInt("1109032560471842826"),
    crosspost_channels: [],
    crosspost_servers: [],
    current_num: 12,
    colour: 15344425,
    end_message: "Click below!",
    end_message_latest_ids: [],
    end_message_replace: false,
    end_message_role_ids: [],
    end_message_ping: false,
    end_message_self_assign: false,
    persistent: true,
  };
}

describe("updateExistingTag", () => {
  it("calls the API and merges the returned tag into state", async () => {
    vi.mocked(updateTag).mockResolvedValueOnce({
      ...makeTag(),
      persistent: false,
      end_message_replace: true,
    });
    const { result } = renderHook(() => useTagContext(), { wrapper });

    let response: { success: boolean; tag?: Tag };
    await act(async () => {
      response = await result.current.updateExistingTag(57722, {
        persistent: false,
        end_message_replace: true,
      });
    });

    expect(response!.success).toBe(true);
    expect(updateTag).toHaveBeenCalledWith(57722, {
      persistent: false,
      end_message_replace: true,
    });
    await waitFor(() => {
      expect(result.current.tags[57722]?.persistent).toBe(false);
      expect(result.current.tags[57722]?.end_message_replace).toBe(true);
    });
  });

  it("returns a failure result without state changes on API error", async () => {
    vi.mocked(updateTag).mockRejectedValueOnce(
      Object.assign(new Error("Request failed with status code 400"), {
        isAxiosError: true,
        response: { data: { message: "name already in use" } },
      })
    );
    const { result } = renderHook(() => useTagContext(), { wrapper });

    let response: { success: boolean; message?: string };
    await act(async () => {
      response = await result.current.updateExistingTag(57722, {
        name: "dupe",
      });
    });

    expect(response!.success).toBe(false);
    expect(response!.message).toBe("name already in use");
    expect(result.current.tags[57722]).toBeUndefined();
  });
});

describe("createNewTag", () => {
  const tagData = {
    name: "New tag",
    guild_id: BigInt("281648235557421056"),
    channel_id: BigInt("1109032560471842826"),
    crosspost_channels: [],
    crosspost_servers: [],
    current_num: null,
    colour: null,
    end_message: null,
    end_message_latest_ids: [],
    end_message_replace: false,
    end_message_role_ids: [],
    end_message_ping: false,
    end_message_self_assign: false,
    persistent: true,
  };

  it("calls the API and merges the returned tag into state", async () => {
    const created: Tag = { ...tagData, tag: 42 };
    vi.mocked(createTag).mockResolvedValueOnce(created);
    const { result } = renderHook(() => useTagContext(), { wrapper });

    let response: { success: boolean; tag?: Tag };
    await act(async () => {
      response = await result.current.createNewTag(tagData);
    });

    expect(response!.success).toBe(true);
    expect(response!.tag).toEqual(created);
    expect(createTag).toHaveBeenCalledWith(tagData);
    await waitFor(() => {
      expect(result.current.tags[42]).toEqual(created);
      expect(result.current.tagsOrder).toContain(42);
    });
  });

  it("returns a failure result without state changes on API error", async () => {
    vi.mocked(createTag).mockRejectedValueOnce(new Error("channel taken"));
    const { result } = renderHook(() => useTagContext(), { wrapper });

    let response: { success: boolean; message?: string };
    await act(async () => {
      response = await result.current.createNewTag(tagData);
    });

    expect(response!.success).toBe(false);
    expect(response!.message).toBe("channel taken");
    expect(result.current.tags[42]).toBeUndefined();
    expect(result.current.tagsOrder).not.toContain(42);
  });
});
