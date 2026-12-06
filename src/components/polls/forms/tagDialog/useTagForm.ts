import { useState, useEffect, useMemo } from "react";
import type { Tag } from "@/types/jocasta";
import { useTagContext } from "@/contexts/TagContext";
import { intToColorHex } from "@/utils";
import config from "@/app/config/config";

// Extended type for form data (includes pending tag fields)
export type TagFormData = Partial<Tag>;

interface UseTagFormProps {
  editingTag?: TagFormData | null;
  onTagCreated: (tag: TagFormData) => void;
  onTagUpdated?: (tag: Tag) => void;
  onUpdateExistingTag?: (
    tagId: number,
    changes: Partial<Omit<Tag, "tag">>
  ) => Promise<{ success: boolean; tag?: Tag; message?: string }>;
  onOpenChange: (open: boolean) => void;
}

export function useTagForm({
  editingTag,
  onTagCreated,
  onTagUpdated,
  onUpdateExistingTag,
  onOpenChange,
}: UseTagFormProps) {
  const [tagName, setTagName] = useState("");
  const [discordChannel, setDiscordChannel] = useState("");
  const [currentNum, setCurrentNum] = useState<number | null>(null);
  const [colour, setColour] = useState("");
  const [endMessage, setEndMessage] = useState("");
  const [endMessageRoleIds, setEndMessageRoleIds] = useState<string[]>([]);
  const [endMessagePing, setEndMessagePing] = useState(false);
  const [endMessageSelfAssign, setEndMessageSelfAssign] = useState(false);
  const [persistent, setPersistent] = useState(true);
  const [endMessageReplace, setEndMessageReplace] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { tags } = useTagContext();
  const isEditing = editingTag !== null;
  const isExistingTag =
    editingTag != null &&
    typeof editingTag.tag === "number" &&
    editingTag.tag > 0;

  // Memoized helpers for existing data
  const existingChannels = useMemo(() => {
    const channelCounts: Record<string, number> = {};
    Object.values(tags).forEach((tag) => {
      if (tag.channel_id) {
        const channelId = tag.channel_id.toString();
        channelCounts[channelId] = (channelCounts[channelId] || 0) + 1;
      }
    });
    return channelCounts;
  }, [tags]);

  const existingRoles = useMemo(() => {
    const roleCounts: Record<string, number> = {};
    Object.values(tags).forEach((tag) => {
      if (tag.end_message_role_ids) {
        tag.end_message_role_ids.forEach((roleId) => {
          const roleIdStr = roleId.toString();
          roleCounts[roleIdStr] = (roleCounts[roleIdStr] || 0) + 1;
        });
      }
    });
    return roleCounts;
  }, [tags]);

  const existingEndMessages = useMemo(() => {
    const messageCounts: Record<string, number> = {};
    Object.values(tags).forEach((tag) => {
      if (tag.end_message && tag.end_message.trim() !== "") {
        const message = tag.end_message.trim();
        messageCounts[message] = (messageCounts[message] || 0) + 1;
      }
    });
    return messageCounts;
  }, [tags]);

  // Effect to disable role-related options when no roles are selected.
  // Runs before the editingTag load effect so a tag mounted with roles keeps
  // its end_message_ping/end_message_self_assign values (the load's setters
  // land after this effect's initial empty-list pass).
  useEffect(() => {
    if (endMessageRoleIds.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
      setEndMessagePing(false);
      setEndMessageSelfAssign(false);
    }
  }, [endMessageRoleIds]);

  // Reset form when editingTag changes
  useEffect(() => {
    if (editingTag) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
      setTagName(editingTag.name || "");
      setDiscordChannel(editingTag.channel_id?.toString() || "");
      setCurrentNum(editingTag.current_num || null);
      setColour(editingTag.colour ? intToColorHex(editingTag.colour) : "");
      setEndMessage(editingTag.end_message || "");
      setEndMessageRoleIds(
        editingTag.end_message_role_ids?.map((id) => id.toString()) || []
      );
      setEndMessagePing(editingTag.end_message_ping || false);
      setEndMessageSelfAssign(editingTag.end_message_self_assign || false);
      setPersistent(editingTag.persistent ?? true);
      setEndMessageReplace(editingTag.end_message_replace ?? false);
    } else {
      // eslint-disable-next-line react-hooks/immutability -- pre-existing, copied from marvel-discord-site
      resetForm();
    }
  }, [editingTag]);

  const resetForm = () => {
    setTagName("");
    setDiscordChannel("");
    setCurrentNum(null);
    setColour("");
    setEndMessage("");
    setEndMessageRoleIds([]);
    setEndMessagePing(false);
    setEndMessageSelfAssign(false);
    setPersistent(true);
    setEndMessageReplace(false);
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    // Re-entry guard: the dialog's Enter keydown handler bypasses the
    // disabled submit button, so both entry paths must stop here while
    // a submit is already in flight.
    if (isSubmitting) return;
    if (!tagName.trim() || !discordChannel.trim()) return;

    // Helper function to convert hex color to number
    const colorToNumber = (hexColor: string): number | null => {
      if (!hexColor) return null;
      const hex = hexColor.replace("#", "");
      return hex ? parseInt(hex, 16) : null;
    };

    // Helper function to convert role IDs to bigint array
    const roleIdsToBigInt = (roleIds: string[]): bigint[] => {
      return roleIds
        .filter((id) => id.trim() !== "")
        .map((id) => BigInt(id.trim()));
    };

    if (isExistingTag && editingTag && onUpdateExistingTag) {
      // POST /tags/update is zod .strict(): never send current_num or
      // guild_id (both are 400s).
      const changes: Partial<Omit<Tag, "tag">> = {
        name: tagName.trim(),
        channel_id: discordChannel ? BigInt(discordChannel) : BigInt(0),
        colour: colorToNumber(colour),
        end_message: endMessage || null,
        end_message_role_ids: roleIdsToBigInt(endMessageRoleIds),
        end_message_ping: endMessagePing,
        end_message_self_assign: endMessageSelfAssign,
        end_message_replace: endMessageReplace,
        persistent: persistent,
      };
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        const result = await onUpdateExistingTag(
          editingTag.tag as number,
          changes
        );
        if (result.success && result.tag) {
          onTagUpdated?.(result.tag);
          onOpenChange(false);
          resetForm();
        } else {
          setSubmitError(result.message || "Failed to update tag");
        }
      } catch (error) {
        setSubmitError(
          error instanceof Error ? error.message : "Failed to update tag"
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const tag: TagFormData = isEditing
      ? {
          ...editingTag,
          name: tagName.trim(),
          channel_id: discordChannel ? BigInt(discordChannel) : BigInt(0),
          current_num: currentNum,
          colour: colorToNumber(colour),
          end_message: endMessage || null,
          end_message_role_ids: roleIdsToBigInt(endMessageRoleIds),
          end_message_ping: endMessagePing,
          end_message_self_assign: endMessageSelfAssign,
          end_message_replace: endMessageReplace,
          persistent: persistent,
        }
      : {
          tag: -Date.now(), // negative ID to indicate it's pending
          name: tagName.trim(),
          channel_id: discordChannel ? BigInt(discordChannel) : BigInt(0),
          colour: colorToNumber(colour),
          current_num: currentNum,
          end_message: endMessage || null,
          end_message_role_ids: roleIdsToBigInt(endMessageRoleIds),
          end_message_ping: endMessagePing,
          end_message_self_assign: endMessageSelfAssign,
          end_message_replace: endMessageReplace,
          persistent: persistent,
          guild_id: BigInt(config.guildId), // Default Marvel Discord guild ID
          crosspost_channels: [],
          crosspost_servers: [],
          end_message_latest_ids: [],
        };

    onTagCreated(tag);
    onOpenChange(false);
    resetForm();
  };

  const handleCancel = () => {
    resetForm();
    onOpenChange(false);
  };

  const canSubmit = tagName.trim() !== "" && discordChannel.trim() !== "";

  return {
    // Form state
    tagName,
    setTagName,
    discordChannel,
    setDiscordChannel,
    currentNum,
    setCurrentNum,
    colour,
    setColour,
    endMessage,
    setEndMessage,
    endMessageRoleIds,
    setEndMessageRoleIds,
    endMessagePing,
    setEndMessagePing,
    endMessageSelfAssign,
    setEndMessageSelfAssign,
    persistent,
    setPersistent,
    endMessageReplace,
    setEndMessageReplace,

    // Computed values
    isEditing,
    isExistingTag,
    canSubmit,
    existingChannels,
    existingRoles,
    existingEndMessages,

    // Form status
    submitError,
    isSubmitting,

    // Actions
    handleSubmit,
    handleCancel,
  };
}
