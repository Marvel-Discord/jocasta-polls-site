import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/axios", () => ({
  axiosPollsInstance: { post: vi.fn(), get: vi.fn() },
}));

import { axiosPollsInstance } from "@/api/axios";
import { updateTag } from "@/api/polls/tags";
import type { Tag } from "@/types/jocasta";

const postMock = vi.mocked(axiosPollsInstance.post);

const changes: Partial<Omit<Tag, "tag">> = {
  name: "Best of 2026",
  channel_id: BigInt("1109032560471842826"),
  colour: 15344425,
  end_message: null,
  end_message_role_ids: [BigInt("1001366301954015282")],
  end_message_ping: true,
  end_message_self_assign: true,
  end_message_replace: true,
  persistent: false,
};

describe("updateTag", () => {
  it("POSTs a bigint-serialized payload with the tag id to /tags/update", async () => {
    const serverTag = { tag: 57722, ...changes } as Tag;
    postMock.mockResolvedValueOnce({ data: serverTag });

    const result = await updateTag(57722, changes);

    expect(result).toEqual(serverTag);
    expect(postMock).toHaveBeenCalledTimes(1);
    expect(postMock).toHaveBeenCalledWith("/tags/update", {
      tag: 57722,
      name: "Best of 2026",
      channel_id: "1109032560471842826",
      colour: 15344425,
      end_message: null,
      end_message_role_ids: ["1001366301954015282"],
      end_message_ping: true,
      end_message_self_assign: true,
      end_message_replace: true,
      persistent: false,
    });
  });

  it("re-throws API errors for the caller to surface", async () => {
    postMock.mockRejectedValueOnce(new Error("Request failed with status code 400"));
    await expect(updateTag(1, { name: "x" })).rejects.toThrow("Request failed");
  });
});
