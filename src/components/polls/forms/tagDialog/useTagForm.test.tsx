import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

vi.mock("@/api/polls/tags", () => ({
  getTags: vi.fn().mockResolvedValue([]),
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/app/config/config", () => ({
  default: { guildId: "1010550869391065169" },
}));

import { TagProvider } from "@/contexts/TagContext";
import { useTagForm } from "./useTagForm";
import type { Tag } from "@/types/jocasta";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <TagProvider>{children}</TagProvider>
);

function makeExistingTag(): Tag {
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
      end_message_role_ids: [BigInt("1001366301954015282")],
    end_message_ping: true,
    end_message_self_assign: true,
    persistent: true,
  };
}

function makeServerTag(): Tag {
  return {
    tag: 42,
    name: "confirmed tag",
    channel_id: BigInt(123),
    guild_id: BigInt("1010550869391065169"),
    crosspost_channels: [],
    crosspost_servers: [],
    current_num: null,
    colour: null,
    end_message: null,
    end_message_latest_ids: [],
    end_message_replace: true,
    end_message_role_ids: [],
    end_message_ping: false,
    end_message_self_assign: false,
    persistent: true,
  };
}

function setup(overrides: Record<string, unknown> = {}) {
  const onCreateNewTagMock = vi
    .fn()
    .mockResolvedValue({ success: true, tag: makeServerTag() });
  const props = {
    editingTag: makeExistingTag(),
    onTagCreated: vi.fn(),
    onTagUpdated: vi.fn(),
    onOpenChange: vi.fn(),
    onUpdateExistingTag: vi.fn(),
    onCreateNewTag: onCreateNewTagMock,
    ...overrides,
  };
  const hook = renderHook((p) => useTagForm(p), {
    initialProps: props,
    wrapper,
  });
  return { hook, props, onCreateNewTagMock };
}

describe("useTagForm existing-tag update", () => {
  it("submits changed fields to onUpdateExistingTag without current_num/guild_id", async () => {
    const { hook, props } = setup();
    const { setEndMessageReplace, setPersistent } = hook.result.current;

    await act(async () => setEndMessageReplace(true));
    await act(async () => setPersistent(false));
    await act(async () => hook.result.current.handleSubmit());

    expect(props.onUpdateExistingTag).toHaveBeenCalledTimes(1);
    const [tagId, changes] = props.onUpdateExistingTag.mock.calls[0];
    expect(tagId).toBe(57722);
    expect(changes).toEqual({
      name: "Best of 2026",
      channel_id: BigInt("1109032560471842826"),
      colour: 15344425,
      end_message: "Click below!",
    end_message_role_ids: [BigInt("1001366301954015282")],
      end_message_ping: true,
      end_message_self_assign: true,
      end_message_replace: true,
      persistent: false,
    });
    expect(props.onTagCreated).not.toHaveBeenCalled();
  });

  it("calls onTagUpdated with the server tag and closes on success", async () => {
    const { hook, props } = setup();
    const serverTag = { ...makeExistingTag(), name: "Best of 2026 (edited)" };
    props.onUpdateExistingTag!.mockResolvedValue({
      success: true,
      tag: serverTag,
    });
    await act(async () => hook.result.current.handleSubmit());
    expect(props.onTagUpdated).toHaveBeenCalledWith(serverTag);
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    expect(hook.result.current.submitError).toBeNull();
  });

  it("keeps the dialog open and surfaces the message on failure", async () => {
    const { hook, props } = setup();
    props.onUpdateExistingTag!.mockResolvedValue({
      success: false,
      message: "name already in use",
    });
    await act(async () => hook.result.current.handleSubmit());
    expect(props.onOpenChange).not.toHaveBeenCalled();
    expect(hook.result.current.submitError).toBe("name already in use");
  });

  it("ignores a second handleSubmit while a submit is in flight (Enter re-entry)", async () => {
    const { hook, props } = setup();
    let resolveUpdate!: (value: { success: boolean; tag: Tag }) => void;
    props.onUpdateExistingTag!.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        })
    );

    // First submit: starts the request and holds it in flight
    await act(async () => {
      hook.result.current.handleSubmit();
    });
    expect(hook.result.current.isSubmitting).toBe(true);

    // Second submit while in flight (e.g. Enter keydown bypassing the
    // disabled submit button) must be a no-op
    await act(async () => {
      hook.result.current.handleSubmit();
    });
    expect(props.onUpdateExistingTag).toHaveBeenCalledTimes(1);

    // Completing the in-flight request finishes normally
    await act(async () => {
      resolveUpdate({ success: true, tag: makeExistingTag() });
    });
    expect(props.onUpdateExistingTag).toHaveBeenCalledTimes(1);
    expect(hook.result.current.isSubmitting).toBe(false);
    expect(props.onTagUpdated).toHaveBeenCalledTimes(1);
  });

});

describe("useTagForm create", () => {
  it("create-mode submits via onCreateNewTag and passes end_message_replace", async () => {
    const { hook, onCreateNewTagMock } = setup({
      editingTag: null,
    });
    const r = hook.result.current;
    await act(async () => {
      r.setTagName("confirmed tag");
      r.setDiscordChannel("1109032560471842826");
      r.setEndMessageReplace(true);
    });
    await act(async () => {
      await hook.result.current.handleSubmit();
    });
    expect(onCreateNewTagMock).toHaveBeenCalledTimes(1);
    const payload = onCreateNewTagMock.mock.calls[0][0];
    expect(payload).toMatchObject({
      name: "confirmed tag",
      end_message_replace: true,
      persistent: true,
      guild_id: BigInt("1010550869391065169"),
    });
    expect(payload.tag).toBeUndefined(); // no client-side id
    expect(hook.result.current.isSubmitting).toBe(false);
  });

  it("create success calls onTagCreated with the server tag and closes", async () => {
    const { hook, props } = setup({
      editingTag: null,
    });
    const r = hook.result.current;
    await act(async () => {
      r.setTagName("confirmed tag");
      r.setDiscordChannel("1109032560471842826");
    });
    await act(async () => {
      await hook.result.current.handleSubmit();
    });
    expect(props.onTagCreated).toHaveBeenCalledTimes(1);
    expect(props.onTagCreated.mock.calls[0][0].tag).toBe(42); // real positive id
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("create failure keeps the form open and surfaces the message", async () => {
    const onCreateNewTagFail = vi
      .fn()
      .mockResolvedValue({ success: false, message: "channel taken" });
    const { hook, props } = setup({
      editingTag: null,
      onCreateNewTag: onCreateNewTagFail,
    });
    const r = hook.result.current;
    await act(async () => {
      r.setTagName("confirmed tag");
      r.setDiscordChannel("1109032560471842826");
    });
    await act(async () => {
      await hook.result.current.handleSubmit();
    });
    expect(props.onTagCreated).not.toHaveBeenCalled();
    expect(props.onOpenChange).not.toHaveBeenCalled();
    expect(hook.result.current.submitError).toBe("channel taken");
  });
});
