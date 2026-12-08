"use client";

import {
  createContext,
  useContext,
  useCallback,
  useRef,
  useState,
  useEffect,
  useMemo,
} from "react";
import { EditState } from "@/types/states";
import { emptyPoll, validatePolls, type ValidationResult } from "@/utils/polls";
import { createPolls, updatePolls, deletePolls } from "@/api/polls/polls";
import { apiErrorMessage } from "@/api/errors";
import { createLogger } from "@/utils/logger";

const logger = createLogger("EditContext");
import { usePollRefetch } from "@/contexts/PollRefetchContext";
import type { Poll } from "@/types/jocasta";
import config from "@/app/config/config";

interface EditedPoll {
  poll: Poll;
  state: EditState;
}

interface EditContextType {
  // State
  editModeEnabled: boolean;
  editablePolls: Poll[];
  editedPolls: EditedPoll[];
  validationResult: ValidationResult;

  // Actions
  setEditModeEnabled: (enabled: boolean) => void;
  handleEditChange: (poll: Poll, state: EditState) => void;
  addNewPoll: () => Poll;
  validatePolls: () => void;
  saveEditedPolls: () => Promise<{ success: boolean; message?: string }>;

  // Computed values
  hasChanges: boolean;
  canSave: boolean;
  changesSummary: string | undefined;
  isSaving: boolean;

  // Helpers
  isPollEditable: (poll: Poll) => boolean;
}

const EditContext = createContext<EditContextType | null>(null);

export function useEditContext() {
  const context = useContext(EditContext);
  if (!context) {
    throw new Error("useEditContext must be used within EditProvider");
  }
  return context;
}

interface EditProviderProps {
  children: React.ReactNode;
  polls: Poll[];
  canEdit: boolean;
}

export function EditProvider({ children, polls }: EditProviderProps) {
  const [editModeEnabled, setEditModeEnabled] = useState(false);
  const [editedPolls, setEditedPolls] = useState<EditedPoll[]>([]);
  const [validationResult, setValidationResult] = useState<ValidationResult>({
    isValid: true,
    errors: new Map(),
  });
  const [isSaving, setIsSaving] = useState(false);

  const { triggerRefetch } = usePollRefetch();

  const validationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Compute editable polls based on current state instead of storing as state
  const editablePolls = useMemo(() => {
    if (!editModeEnabled) return [];

    const newPolls = polls.filter(
      (poll) =>
        !editedPolls.some((editablePoll) => editablePoll.poll.id === poll.id)
    );

    return [
      ...editedPolls.map((editablePoll) => editablePoll.poll),
      ...newPolls,
    ];
  }, [editModeEnabled, editedPolls, polls]);

  // Function to validate polls on demand
  const validateCurrentPolls = useCallback(() => {
    if (!editModeEnabled) {
      setValidationResult({ isValid: true, errors: new Map() });
      return;
    }

    // Validate all polls that are being edited (including new polls)
    const pollsToValidate = editablePolls.filter((poll) => {
      // Include new polls (negative IDs) or polls that are in the edited list
      return (
        poll.id < 0 || editedPolls.some((edited) => edited.poll.id === poll.id)
      );
    });

    if (pollsToValidate.length === 0) {
      setValidationResult({ isValid: true, errors: new Map() });
      return;
    }

    // Get original polls for comparison (for published poll validation)
    const originalPolls = polls.filter((poll) =>
      pollsToValidate.some((p) => p.id === poll.id)
    );

    const result = validatePolls(pollsToValidate, originalPolls);
    setValidationResult(result);
  }, [editModeEnabled, editablePolls, editedPolls, polls]);

  // Debounced validation to avoid lag during typing
  const debouncedValidation = useCallback(() => {
    // Clear existing timeout
    if (validationTimeoutRef.current) {
      clearTimeout(validationTimeoutRef.current);
    }

    // Set new timeout
    validationTimeoutRef.current = setTimeout(() => {
      validateCurrentPolls();
    }, 1000);
  }, [validateCurrentPolls]);

  const handleEditChange = useCallback(
    (poll: Poll, state: EditState) => {
      setEditedPolls((prev) => {
        const alreadyEdited = prev.find((p) => p.poll.id === poll.id);
        if (state === EditState.NONE) {
          return alreadyEdited
            ? prev.filter((p) => p.poll.id !== poll.id)
            : prev;
        }
        if (!alreadyEdited) {
          if (state === EditState.DELETE && poll.id < 0) {
            // For new polls being deleted, just remove from edited list
            return prev.filter((p) => p.poll.id !== poll.id);
          }
          return [...prev, { poll, state }];
        }
        // If already edited and it's a new poll being deleted, remove it completely
        if (state === EditState.DELETE && poll.id < 0) {
          return prev.filter((p) => p.poll.id !== poll.id);
        }
        // Update the existing entry
        return prev.map((p) => (p.poll.id === poll.id ? { poll, state } : p));
      });
    },
    [debouncedValidation]
  );

  const addNewPoll = useCallback(() => {
    const newPoll = emptyPoll();
    setEditedPolls((prev) => [
      { poll: newPoll, state: EditState.CREATE },
      ...prev,
    ]);
    // Validation will run via the editedPolls effect
    return newPoll;
  }, []);

  // Run debounced validation whenever the edited polls list changes while in edit mode.
  // This ensures validation runs after state updates (avoids using stale editedPolls inside the validator).
  useEffect(() => {
    if (!editModeEnabled) return;
    debouncedValidation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editedPolls, editModeEnabled]);

  const isPollEditable = useCallback(
    (poll: Poll) => {
      return editModeEnabled && poll.guild_id.toString() === config.guildId;
    },
    [editModeEnabled]
  );

  const saveEditedPolls = useCallback(async (): Promise<{
    success: boolean;
    message?: string;
  }> => {
    if (editedPolls.length === 0) {
      return { success: true, message: "No changes to save" };
    }

    setIsSaving(true);

    try {
      // Separate polls by action type
      const pollsToCreate = editedPolls
        .filter((ep) => ep.state === EditState.CREATE)
        .map((ep) => {
          const { id, ...pollWithoutId } = ep.poll;
          return pollWithoutId;
        });

      const pollsToUpdate = editedPolls
        .filter((ep) => ep.state === EditState.UPDATE)
        .map((ep) => ep.poll);

      const pollsToDelete = editedPolls
        .filter((ep) => ep.state === EditState.DELETE)
        .map((ep) => ep.poll.id.toString());

      // Execute API calls
      const promises = [];

      if (pollsToCreate.length > 0) {
        promises.push(createPolls(pollsToCreate));
      }

      if (pollsToUpdate.length > 0) {
        // Pass the pre-edit originals so unchanged-null end_times are
        // omitted from the payload (a bot-side /end between fetch and
        // save must not be cleared by a stale null).
        const originalsById = new Map(polls.map((p) => [p.id, p]));
        promises.push(updatePolls(pollsToUpdate, originalsById));
      }

      if (pollsToDelete.length > 0) {
        promises.push(deletePolls(pollsToDelete));
      }

      await Promise.all(promises);

      // Clear edited state after successful save
      setEditedPolls([]);

      // Trigger refetch of polls
      triggerRefetch();

      const successMessage = [];
      if (editedPolls.length > 0) {
        successMessage.push("polls saved");
      }

      return {
        success: true,
        message:
          successMessage.length > 0
            ? `${successMessage.join(" and ")} successfully!`
            : "Changes saved successfully!",
      };
    } catch (error) {
      logger.error("Failed to save changes:", error);
      return {
        success: false,
        message: apiErrorMessage(error, "Failed to save changes"),
      };
    } finally {
      setIsSaving(false);
    }
  }, [editedPolls]);

  // Reset edit state when disabled
  useEffect(() => {
    if (!editModeEnabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
      setEditedPolls([]);
      setValidationResult({ isValid: true, errors: new Map() });
    }
  }, [editModeEnabled]);

  // Validate polls when entering edit mode
  useEffect(() => {
    if (editModeEnabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
      validateCurrentPolls();
    }
  }, [editModeEnabled, validateCurrentPolls]);

  // Cleanup validation timeout on unmount
  useEffect(() => {
    return () => {
      if (validationTimeoutRef.current) {
        clearTimeout(validationTimeoutRef.current);
      }
    };
  }, []);

  // Computed values
  const hasChanges = editedPolls.length > 0;
  const canSave = validationResult.isValid;

  const changesSummary = useMemo(() => {
    if (editedPolls.length === 0) return undefined;

    const tallyPollsCreated = editedPolls.filter(
      (editedPoll) => editedPoll.state === EditState.CREATE
    );
    const tallyPollsUpdated = editedPolls.filter(
      (editedPoll) => editedPoll.state === EditState.UPDATE
    );
    const tallyPollsDeleted = editedPolls.filter(
      (editedPoll) => editedPoll.state === EditState.DELETE
    );

    // Helper that accepts singular and plural labels to avoid naive 's' suffixing
    const formatCount = (
      count: number,
      singularLabel: string,
      pluralLabel?: string
    ) => {
      if (count <= 0) return null;
      const label =
        count === 1 ? singularLabel : pluralLabel ?? `${singularLabel}s`;
      return `${count} ${label}`;
    };

    const changes = [
      formatCount(tallyPollsCreated.length, "poll created", "polls created"),
      formatCount(tallyPollsUpdated.length, "poll updated", "polls updated"),
      formatCount(tallyPollsDeleted.length, "poll deleted", "polls deleted"),
    ].filter(Boolean);

    return changes.join(", ");
  }, [editedPolls]);

  const value: EditContextType = {
    editModeEnabled,
    editablePolls,
    editedPolls,
    validationResult,
    setEditModeEnabled,
    handleEditChange,
    addNewPoll,
    validatePolls: validateCurrentPolls,
    saveEditedPolls,
    hasChanges,
    canSave,
    changesSummary,
    isSaving,
    isPollEditable,
  };

  return <EditContext.Provider value={value}>{children}</EditContext.Provider>;
}
