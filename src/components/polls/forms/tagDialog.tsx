import { Dialog } from "@radix-ui/themes";
import {
  StyledDialogContent,
  StyledDialogDescription,
  StyledDialogTitle,
} from "./tagDialog/styles";
import { TagForm } from "./tagDialog/TagForm";
import type { TagFormData } from "./tagDialog/useTagForm";
import type { Tag } from "@/types/jocasta";

// Re-export the shared form pieces so consumers importing "../forms/tagDialog"
// (which resolves to this file, not the tagDialog/ barrel) get one facade.
export { TagForm };
export type { TagFormData };
export {
  StyledDialogContent,
  StyledDialogTitle,
  StyledDialogDescription,
};

interface TagDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTagCreated: (tag: TagFormData) => void;
  onTagUpdated?: (tag: Tag) => void;
  editingTag?: TagFormData | null;
}

export function TagDialog({
  open,
  onOpenChange,
  onTagCreated,
  onTagUpdated,
  editingTag = null,
}: TagDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <StyledDialogContent>
        <TagForm
          editingTag={editingTag}
          onTagCreated={onTagCreated}
          onTagUpdated={onTagUpdated}
          onOpenChange={onOpenChange}
        />
      </StyledDialogContent>
    </Dialog.Root>
  );
}
