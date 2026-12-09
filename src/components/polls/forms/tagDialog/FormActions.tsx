import { Dialog, Flex } from "@radix-ui/themes";
import { ArrowLeft } from "lucide-react";
import {
  ActionButtonsContainer,
  BackButton,
  CancelButton,
  SubmitButton,
} from "./styles";

interface FormActionsProps {
  isEditing: boolean;
  onCancel: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
  isSaving?: boolean;
  onBack?: () => void;
  backLabel?: string;
}

export function FormActions({
  isEditing,
  onCancel,
  onSubmit,
  canSubmit,
  isSaving = false,
  onBack,
  backLabel = "Back to tags",
}: FormActionsProps) {
  return (
    <ActionButtonsContainer $hasBack={onBack !== undefined}>
      {onBack && (
        <BackButton onClick={onBack}>
          <ArrowLeft size={14} />
          {backLabel}
        </BackButton>
      )}
      <Flex gap="3">
        <Dialog.Close>
          <CancelButton onClick={onCancel} disabled={isSaving}>
            Cancel
          </CancelButton>
        </Dialog.Close>
        <SubmitButton onClick={onSubmit} disabled={!canSubmit || isSaving}>
          {isSaving
            ? isEditing
              ? "Saving..."
              : "Creating..."
            : isEditing
            ? "Save Changes"
            : "Create Tag"}
        </SubmitButton>
      </Flex>
    </ActionButtonsContainer>
  );
}
