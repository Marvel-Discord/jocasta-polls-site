"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, Flex, Select, Text } from "@radix-ui/themes";
import styled from "styled-components";
import { Edit, Plus, ArrowUpDown } from "lucide-react";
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

  &:focus-visible {
    background-color: var(--gray-a3);
    outline: 2px solid var(--accent-a9);
    outline-offset: -2px;
  }
`;

const ChannelName = styled(Text)`
  color: var(--gray-a11);
  flex-grow: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PencilGlyph = styled.span`
  align-items: center;
  color: var(--gray-a11);
  display: flex;
  flex-shrink: 0;
`;

type View = "list" | "form";

interface TagsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TagsDialog({ open, onOpenChange }: TagsDialogProps) {
  const { tags, tagsOrder } = useTagContext();
  const { getChannelName } = useChannels();
  const [view, setView] = useState<View>("list");
  const [selectedTag, setSelectedTag] = useState<TagFormData | null>(null);
  const [sortKey, setSortKey] = useState<TagSortKey>("polls-desc");

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets state when the dialog closes
      setView("list");
      setSelectedTag(null);
      setSortKey("polls-desc");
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

  const handleTagCreated = () => {
    toast.success("Tag created");
  };

  const handleTagUpdated = () => {
    toast.success("Tag updated");
  };

  const channelLabel = (tag: TagFormData) => {
    if (tag.channel_id === undefined) return "unknown channel";
    const name = getChannelName(tag.channel_id.toString());
    return name ? `#${name}` : "unknown channel";
  };

  const total = tagsOrder.length;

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
                <Select.Trigger variant="soft" aria-label="Sort tags">
                  <Flex align="center" gap="1">
                    {sortOptions.find((option) => option.value === sortKey)
                      ?.label ?? "Most polls"}
                    <ArrowUpDown size={14} />
                  </Flex>
                </Select.Trigger>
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
            {serverTags.map((tag) => (
              <TagRow
                key={tag.tag}
                role="button"
                tabIndex={0}
                aria-label={`Edit tag ${tag.name}`}
                onClick={() => openForm(tag)}
                onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openForm(tag);
                  }
                }}
              >
                <TagPill $tag={tag}>{tag.name}</TagPill>
                <ChannelName>{channelLabel(tag)}</ChannelName>
                {tag.poll_count !== undefined && (
                  <Text size="1" color="gray">
                    ({tag.poll_count}{" "}
                    {tag.poll_count === 1 ? "poll" : "polls"})
                  </Text>
                )}
                <PencilGlyph>
                  <Edit size={14} aria-hidden="true" />
                </PencilGlyph>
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
