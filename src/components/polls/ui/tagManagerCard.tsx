"use client";

import { useState } from "react";
import { Button, Card, Flex, Text } from "@radix-ui/themes";
import styled from "styled-components";
import { Edit, Tags } from "lucide-react";
import { toast } from "sonner";

import type { Tag } from "@/types/jocasta";
import { useTagContext } from "@/contexts/TagContext";
import { TagDialog } from "../forms/tagDialog";

const CardStyle = styled(Card)`
  padding: 8px;
`;

const TagHeader = styled(Text)`
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
`;

const StyledText = styled(Text)`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export function TagManagerCard() {
  const { tags, tagsOrder } = useTagContext();
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);

  if (tagsOrder.length === 0) return null;

  return (
    <CardStyle>
      <Flex direction="column" gap="1">
        <TagHeader>
          <Tags size={18} />
          Tags
        </TagHeader>
        {tagsOrder.map((tagId) => {
          const tag = tags[tagId];
          if (!tag) return null;
          return (
            <Flex key={tag.tag} align="center" gap="2">
              <Button
                variant="ghost"
                size="1"
                onClick={() => {
                  setEditingTag(tag);
                  setTagDialogOpen(true);
                }}
              >
                <Edit size={14} />
              </Button>
              <StyledText>{tag.name}</StyledText>
            </Flex>
          );
        })}
      </Flex>
      <TagDialog
        open={tagDialogOpen}
        onOpenChange={setTagDialogOpen}
        onTagCreated={() => {}}
        onTagUpdated={() => {
          toast.success("Tag updated");
          setEditingTag(null);
        }}
        editingTag={editingTag}
      />
    </CardStyle>
  );
}
