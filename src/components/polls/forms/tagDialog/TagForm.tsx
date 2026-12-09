import { ChangeEvent, useState } from "react";
import { AlertDialog, Button, Flex, Text } from "@radix-ui/themes";
import { ChannelSelect } from "../channelSelect";
import { RoleSelect } from "../roleSelect";
import { EndMessageSelect } from "../endMessageSelect";
import { useTagContext } from "@/contexts/TagContext";
import type { Tag } from "@/types/jocasta";
import {
  FormContainer,
  RequiredFieldsContainer,
  OptionalFieldsContainer,
  SectionTitle,
  StyledTextField,
  StyledTextArea,
  HelperText,
  StyledDialogTitle,
} from "./styles";
import { useTagForm, type TagFormData } from "./useTagForm";
import { ColorPicker } from "./ColorPicker";
import { FieldWrapper } from "./FieldWrapper";
import { TagOptions as RoleOptions } from "./RoleOptions";
import { FormActions } from "./FormActions";

export interface TagFormProps {
  editingTag?: TagFormData | null;
  onTagCreated: (tag: Tag) => void;
  onTagUpdated?: (tag: Tag) => void;
  onOpenChange: (open: boolean) => void;
  onBack?: () => void;
}

export function TagForm({
  editingTag = null,
  onTagCreated,
  onTagUpdated,
  onOpenChange,
  onBack,
}: TagFormProps) {
  const { updateExistingTag, createNewTag } = useTagContext();

  const {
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
    isEditing,
    isExistingTag,
    canSubmit,
    existingChannels,
    existingRoles,
    existingEndMessages,
    submitError,
    isSubmitting,
    handleSubmit,
    handleCancel,
  } = useTagForm({
    editingTag,
    onTagCreated,
    onTagUpdated,
    onUpdateExistingTag: updateExistingTag,
    onCreateNewTag: createNewTag,
    onOpenChange,
  });

  const [confirmCreate, setConfirmCreate] = useState(false);

  // True creation (no editingTag) confirms before committing: tags cannot
  // be deleted once created. Editing an existing or pending tag never does.
  const attemptSubmit = () => {
    if (!isEditing && canSubmit && !isSubmitting) {
      setConfirmCreate(true);
      return;
    }
    handleSubmit();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      attemptSubmit();
    }
  };

  const handleEndMessageChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setEndMessage(e.target.value);
  };

  return (
    <>
      <StyledDialogTitle>
        {isEditing ? "Edit Tag" : "Create Tag"}
      </StyledDialogTitle>

      <FormContainer>
        <RequiredFieldsContainer>
          <FieldWrapper label="Tag Name" required>
            <StyledTextField
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="Enter tag name"
              onKeyDown={handleKeyDown}
            />
          </FieldWrapper>

          <FieldWrapper label="Discord Channel" required>
            <ChannelSelect
              value={discordChannel}
              onValueChange={setDiscordChannel}
              placeholder="Select a channel for this tag..."
              disabled={isEditing && !isExistingTag}
              existingChannelUsage={existingChannels}
            />
          </FieldWrapper>
        </RequiredFieldsContainer>

        <OptionalFieldsContainer>
          <SectionTitle>Optional</SectionTitle>

          <FieldWrapper
            label="Starting Number"
            helperText={
              isExistingTag
                ? "Read-only: the server owns the poll counter."
                : "Starting value for poll numbering. Empty to leave unnumbered."
            }
          >
            <StyledTextField
              type="number"
              value={currentNum?.toString() || ""}
              onChange={(e) =>
                setCurrentNum(
                  e.target.value ? parseInt(e.target.value) : null
                )
              }
              placeholder="Starting value for poll numbering"
              disabled={isExistingTag}
            />
          </FieldWrapper>

          <FieldWrapper label="Color">
            <ColorPicker value={colour} onChange={setColour} />
          </FieldWrapper>

          <FieldWrapper label="End Message">
            <EndMessageSelect
              value={endMessage}
              onValueChange={setEndMessage}
              placeholder="Select an existing end message..."
              existingEndMessages={existingEndMessages}
            />
            <HelperText>Or type a custom message:</HelperText>
            <StyledTextArea
              value={endMessage}
              onChange={handleEndMessageChange}
              placeholder="Message to send after each poll"
              rows={3}
            />
          </FieldWrapper>

          <FieldWrapper label="Ping Role IDs">
            <RoleSelect
              value={endMessageRoleIds}
              onValueChange={setEndMessageRoleIds}
              placeholder="Select roles to ping and self-assign"
              existingRoleUsage={existingRoles}
            />
          </FieldWrapper>

          <FieldWrapper label="Role Options">
            <RoleOptions
              endMessageRoleIds={endMessageRoleIds}
              endMessagePing={endMessagePing}
              endMessageSelfAssign={endMessageSelfAssign}
              endMessageReplace={endMessageReplace}
              persistent={persistent}
              onEndMessagePingChange={setEndMessagePing}
              onEndMessageSelfAssignChange={setEndMessageSelfAssign}
              onEndMessageReplaceChange={setEndMessageReplace}
              onPersistentChange={setPersistent}
            />
          </FieldWrapper>
        </OptionalFieldsContainer>

        <FormActions
          isEditing={isEditing}
          onCancel={handleCancel}
          onSubmit={attemptSubmit}
          canSubmit={canSubmit && !isSubmitting}
          isSaving={isSubmitting}
          onBack={onBack}
        />
        {submitError && (
          <Text size="1" color="red">
            {submitError}
          </Text>
        )}
      </FormContainer>

      <AlertDialog.Root open={confirmCreate} onOpenChange={setConfirmCreate}>
        <AlertDialog.Content maxWidth="380px">
          <AlertDialog.Title>Create this tag?</AlertDialog.Title>
          <AlertDialog.Description>
            Tags can&apos;t be deleted once created.
          </AlertDialog.Description>
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel>
              <Button variant="soft" color="gray">
                Cancel
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action>
              <Button onClick={handleSubmit}>Create Tag</Button>
            </AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  );
}
