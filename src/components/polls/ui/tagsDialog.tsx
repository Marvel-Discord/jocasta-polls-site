"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, Flex, Select, Text } from "@radix-ui/themes";
import styled from "styled-components";
import { Edit, Plus } from "lucide-react";
import { toast } from "sonner";

import { useTagContext } from "@/contexts/TagContext";
import { useChannels } from "@/contexts/ChannelsContext";
import {
  TagForm,
  StyledDialogContent,
  StyledDialogTitle,
  StyledDialogDescription,
} from "../forms/tagDialog";
import type { TagFormData } from "../forms/tagDialog";
import { TagPill } from "./tagPill";
import {
  availableSortOptions,
  hasTagStats,
  sortTagEntries,
  type TagSortKey,
} from "./tagSort";

const TagRow = styled(Flex)`
  align-items: center;
  border-radius: var(--radius-2);
  cursor: pointer;
  gap: 8px;
  padding: 4px 8px;

  &:hover {
    background-color: var(--gray-a3);
  }
`;

const ChannelName = styled(Text)`
  color: var(--gray-a11);
  flex-grow: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const EditIconButton = styled(Button)`
  margin-right: 6px;
`;

type View = "list" | "form";

interface TagsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TagsDialog({ open, onOpenChange }: TagsDialogProps) {
  const { tags, tagsOrder, pendingTags, addPendingTag, updatePendingTag } =
    useTagContext();
  const { getChannelName } = useChannels();
  const [view, setView] = useState<View>("list");
  const [selectedTag, setSelectedTag] = useState<TagFormData | null>(null);
  const [sortKey, setSortKey] = useState<TagSortKey>("default");

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets state when the dialog closes
      setView("list");
      setSelectedTag(null);
      setSortKey("default");
    }
  }, [open]);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && view === "form") {
      // Cancel / ESC / overlay click inside the form view goes back to
      // the list instead of closing the whole dialog.
      setView("list");
      return;
    }
    onOpenChange(nextOpen);
  };

  const openForm = (tag: TagFormData | null) => {
    setSelectedTag(tag);
    setView("form");
  };

  const handleTagCreated = (tag: TagFormData) => {
    if (selectedTag && selectedTag.tag !== undefined) {
      updatePendingTag(selectedTag.tag, tag);
      toast.success("Tag updated");
    } else {
      addPendingTag(tag);
      toast.success("Tag created");
    }
  };

  const handleTagUpdated = () => {
    toast.success("Tag updated");
  };

  const channelLabel = (tag: TagFormData) => {
    if (tag.channel_id === undefined) return "unknown channel";
    const name = getChannelName(tag.channel_id.toString());
    return name ? `#${name}` : "unknown channel";
  };

  const total = pendingTags.length + tagsOrder.length;

  const serverTags = useMemo(() => {
    const entries = tagsOrder
      .map((id) => tags[id])
      .filter((tag) => tag !== undefined);
    return sortTagEntries(entries, sortKey);
  }, [tags, tagsOrder, sortKey]);

  const sortOptions = useMemo(
    () => availableSortOptions(hasTagStats(Object.values(tags))),
    [tags]
  );

  return (
    <Dialog.Root open={open} onOpenChange={handleDialogOpenChange}>
      <StyledDialogContent>
        {view === "list" ? (
          <Flex direction="column" gap="2">
            <Flex justify="between" align="center">
              <StyledDialogTitle>Tags ({total})</StyledDialogTitle>
              <Select.Root
                size="1"
                value={sortKey}
                onValueChange={(value) => setSortKey(value as TagSortKey)}
              >
                <Select.Trigger variant="soft" aria-label="Sort tags" />
                <Select.Content>
                  {sortOptions.map((option) => (
                    <Select.Item key={option.value} value={option.value}>
                      {option.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </Flex>
            <StyledDialogDescription>
              Select a tag to edit it, or create a new one.
            </StyledDialogDescription>
            {total === 0 && (
              <Text color="gray">
                No tags yet — create one to categorise polls.
              </Text>
            )}
            {pendingTags.map((tag, index) => (
              <TagRow
                key={tag.tag ?? `pending-${index}`}
                onClick={() => openForm(tag)}
              >
                <TagPill $tag={tag}>{tag.name ?? "(unnamed)"}</TagPill>
                <ChannelName>{channelLabel(tag)}</ChannelName>
                <Text size="1" color="gray">
                  pending
                </Text>
                <EditIconButton
                  variant="ghost"
                  size="1"
                  aria-label={`Edit tag ${tag.name ?? ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openForm(tag);
                  }}
                >
                  <Edit size={14} />
                </EditIconButton>
              </TagRow>
            ))}
            {serverTags.map((tag) => (
              <TagRow key={tag.tag} onClick={() => openForm(tag)}>
                <TagPill $tag={tag}>{tag.name}</TagPill>
                <ChannelName>{channelLabel(tag)}</ChannelName>
                <EditIconButton
                  variant="ghost"
                  size="1"
                  aria-label={`Edit tag ${tag.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openForm(tag);
                  }}
                >
                  <Edit size={14} />
                </EditIconButton>
              </TagRow>
            ))}
            <Flex justify="end" mt="4">
              <Button onClick={() => openForm(null)}>
                <Plus size={16} />
                Create new tag
              </Button>
            </Flex>
          </Flex>
        ) : (
          <TagForm
            editingTag={selectedTag}
            onTagCreated={handleTagCreated}
            onTagUpdated={handleTagUpdated}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setView("list");
            }}
            onBack={() => setView("list")}
          />
        )}
      </StyledDialogContent>
    </Dialog.Root>
  );
}
