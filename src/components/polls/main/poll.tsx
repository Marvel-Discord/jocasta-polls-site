import type { Poll, PollInfo, Tag } from "@/types/jocasta";
import {
  Container,
  Flex,
  Heading,
  Skeleton,
  TextField,
  Button,
  Tooltip,
} from "@radix-ui/themes";
import ImportFromClipboardButton from "./ImportFromClipboardButton";
import styled from "styled-components";
import { Choices, ChoicesSkeleton } from "../forms/choices";
import { PollControls } from "../forms/choices/PollControls";
import { useMemo, useRef, useState, useCallback, useEffect } from "react";
import {
  PollCardHeader,
  PollCardHeaderSkeleton,
  MarkdownDescription,
} from "../ui";
import { useAuthContext } from "@/contexts/AuthProvider";
import { useTagContext } from "@/contexts/TagContext";
import { useIsMobile } from "@/utils/isMobile";
import {
  cleanUrlSafeString,
  extractDescriptionWithRegex,
  filterDescriptionWithRegex,
  trimRunningStringMultiLine,
  trimRunningStringSingleLine,
} from "@/utils";
import { AutoGrowingTextAreaStyled } from "../forms/autoGrowingRadixTextArea";
import { Image, ImageOff, MessageSquarePlus, Trash2, Undo } from "lucide-react";
import { EditState } from "@/types/states";
import { useDraft } from "@/hooks/useDraft";
import { pollFieldsEqual } from "@/utils/polls";

const CardBox = styled(Flex)<{ $color?: string; $state?: EditState }>`
  background-color: var(--gray-a3);
  border-radius: var(--radius-3);
  padding: 1.5rem;
  transition: box-shadow 0.2s ease-in-out, outline 0.2s ease-in-out,
    opacity 0.2s ease-in-out;
  width: 100%;

  ${({ $color, $state }) => {
    const isEdited = $state === EditState.UPDATE || $state === EditState.CREATE;
    const isDeleted = $state === EditState.DELETE;
    const outlineStyle = isDeleted ? "dotted" : isEdited ? "dashed" : "solid";
    const outlineColor = $color
      ? `rgba(${$color}, ${isDeleted || isEdited ? "1" : "0"})`
      : isEdited || isDeleted
      ? "var(--red-9)"
      : "rgba(234, 35, 40, 0)";
    const opacity = isDeleted ? "0.75" : "1";

    return `
      outline: 0.2rem ${outlineStyle} ${outlineColor};
      opacity: ${opacity};
    `;
  }}

  &:hover {
    ${({ $color, $state }) => {
      const isEdited =
        $state === EditState.UPDATE || $state === EditState.CREATE;
      const isDeleted = $state === EditState.DELETE;

      const outlineStyle = isDeleted ? "dotted" : isEdited ? "dashed" : "solid";
      const shadowOpacity = isDeleted ? "0.2" : "0.1";

      const hoverColor = $color ?? "234, 35, 40";

      return `
        box-shadow: 0 0 3rem rgba(${hoverColor}, ${shadowOpacity});
        outline: 0.2rem ${outlineStyle} rgba(${hoverColor}, 1);
      `;
    }}
  }
`;

const NewPollButtonContainer = styled(Button)`
  align-items: center;
  cursor: pointer;
  height: 100%;
  justify-content: center;
  padding-block: 1rem;
  padding-inline: 1rem;
  transition: box-shadow 0.2s ease-in-out;
`;

const NewPollButtonManual = styled(NewPollButtonContainer)`
  flex: 1;
`;

// NewPollButtonImport removed — Import button replaced by ImportFromClipboardButton component

const NewPollButtonWrapper = styled(Flex)`
  width: 100%;
`;

const PollImage = styled.img`
  height: auto;
  max-width: 100%;
  object-fit: cover;
  width: 100%;
`;

const PollImageSkeleton = styled(Skeleton)`
  aspect-ratio: 50 / 21;
  border-radius: var(--radius-5);
  display: block;
  height: auto;
  min-height: 0;
  object-fit: cover;
  width: 100%;
`;

const ImageContainer = styled(Container)`
  max-width: var(--container-3);
  width: 100%;
`;

const CardTitleBlock = styled(Flex)`
  width: 100%;
`;

const Question = styled(Heading).attrs<{ $isMobile: boolean }>(
  ({ $isMobile }) => ({
    size: $isMobile ? "5" : "7",
    weight: "medium",
    align: "left",
  })
)``;

const QuestionEditable = styled(AutoGrowingTextAreaStyled)<{
  $isMobile: boolean;
}>`
  flex: 1;

  ${({ $isMobile }) =>
    `
      min-height: var(${
        $isMobile ? "--heading-line-height-5" : "--heading-line-height-7"
      });
    `}

  > textarea {
    font-weight: var(--font-weight-medium);

    ${({ $isMobile }) => `
      font-size: var(${$isMobile ? "--font-size-5" : "--font-size-7"});
      letter-spacing: calc(var(${
        $isMobile ? "--letter-spacing-5" : "--letter-spacing-7"
      }) + var(--heading-letter-spacing));
      `}
`;

const DescriptionEditable = styled(AutoGrowingTextAreaStyled)`
  min-height: var(--line-height-2);

  > textarea {
    letter-spacing: 0.02rem;
  }
`;

const ImageUrlInput = styled(TextField.Root)`
  min-width: 50%;
  background-color: var(--gray-a2);
`;

export function PollCard({
  poll,
  tag,
  guild,
  userVote,
  setUserVote,
  editable = false,
  updatePoll,
}: {
  poll: Poll;
  tag?: Tag;
  guild: PollInfo;
  userVote?: number;
  setUserVote?: (vote: number | undefined) => void;
  editable?: boolean;
  updatePoll?: (poll: Poll, state: EditState) => void;
}) {
  const { user } = useAuthContext();
  const isMobile = useIsMobile();
  const [votes, setVotes] = useState(poll.votes || []);
  const [totalVotes, setTotalVotes] = useState(poll.total_votes);
  // Tallies a manager fetched on demand for a hidden poll (view-only; the
  // list API returns votes: null for hidden polls even to managers).
  const [revealedVotes, setRevealedVotes] = useState<number[] | null>(null);

  // Keep votes state in sync with poll changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
    setVotes(poll.votes || []);
    setTotalVotes(poll.total_votes);
  }, [poll.votes, poll.total_votes]);

  // A different poll means previously fetched tallies are stale: drop them
  // so the manager re-fetches on demand.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resets a stale manager reveal when the poll changes
    setRevealedVotes(null);
  }, [poll.id]);

  // Update showVotes when userVote changes
  useEffect(() => {
    if (!editable) {
      // eslint-disable-next-line react-hooks/immutability -- pre-existing, copied from marvel-discord-site
      setShowVotes((userVote !== undefined || !user) && poll.show_voting);
    }
  }, [userVote, user, poll.show_voting, editable]);

  const { draft, setField, dirty, reset } = useDraft(poll, pollFieldsEqual);
  const [willDelete, setWillDelete] = useState(false);

  // updatePoll (EditContext.handleEditChange) is reference-unstable: it changes
  // whenever editedPolls changes, because its useCallback deps chain through
  // debouncedValidation -> validateCurrentPolls -> [editedPolls, ...]. Putting
  // it in the notifying effect's deps would loop: effect fires -> updatePoll
  // writes to editedPolls -> updatePoll ref changes -> effect fires again.
  // Hold it in a ref so the effect only fires on actual draft/state changes.
  const updatePollRef = useRef(updatePoll);
  // eslint-disable-next-line react-hooks/refs -- pre-existing, copied from marvel-discord-site
  updatePollRef.current = updatePoll;

  // Reset all local state when (re-)entering edit mode. Without this, discard
  // (or save+refetch) leaves the previous session's edits in local state, so
  // re-entering edit mode shows stale dirty state and re-pushes the entry.
  // skipNotifyRef prevents the notifying effect from pushing the stale draft
  // before the reset applies on that first render.
  const prevEditableRef = useRef(editable);
  const skipNotifyRef = useRef(false);

  const [questionText, setQuestionText] = useState(poll.question);
  const [descriptionText, setDescriptionText] = useState(
    filterDescriptionWithRegex(poll.description) || ""
  );
  const [descriptionAdditionalText, setDescriptionAdditionalText] = useState(
    extractDescriptionWithRegex(poll.description) || ""
  );
  const [imageUrl, setImageUrl] = useState(poll.image || "");
  const [imageError, setImageError] = useState(false);
  const [currentTagId, setCurrentTagId] = useState<number>(() =>
    Number(tag?.tag ?? 0)
  );
  const [threadQuestion, setThreadQuestion] = useState(
    poll.thread_question || ""
  );
  const [showVotes, setShowVotes] = useState(
    editable
      ? poll.show_voting
      : (userVote !== undefined || !user) && poll.show_voting
  );

  // The selected tag is stored as an id and derived from TagContext so the
  // header pill and outline colour track edits made in the tags modal
  // (updateExistingTag) live, instead of showing a selection-time snapshot
  // until the tag is re-selected.
  const { tags } = useTagContext();
  const currentTag = tags[currentTagId] ?? null;

  const filteredDescription = filterDescriptionWithRegex(poll.description);

  const state = useMemo(() => {
    if (!editable) return EditState.NONE;
    return willDelete
      ? EditState.DELETE
      : poll.id < 0
        ? EditState.CREATE
        : dirty
          ? EditState.UPDATE
          : EditState.NONE;
  }, [editable, willDelete, dirty, poll.id]);

  useEffect(() => {
    if (editable && !prevEditableRef.current) {
      // Entering edit mode: reset every local state cell to current poll/tag.
      skipNotifyRef.current = true;
      reset(poll);
      setQuestionText(poll.question);
      setDescriptionText(filterDescriptionWithRegex(poll.description) || "");
      setDescriptionAdditionalText(
        extractDescriptionWithRegex(poll.description) || ""
      );
      setImageUrl(poll.image || "");
      setCurrentTagId(Number(tag?.tag ?? 0));
      setThreadQuestion(poll.thread_question || "");
      setWillDelete(false);
      // A manager's view-mode reveal must not leak into the editor: drop the
      // fetched tallies and reset the votes toggle to its edit-mode initial
      // value, keeping edit-mode rendering unchanged.
      setRevealedVotes(null);
      setShowVotes(poll.show_voting);
    }
    prevEditableRef.current = editable;
  }, [editable, poll, tag, reset]);

  useEffect(() => {
    if (!editable) return;
    if (skipNotifyRef.current) {
      skipNotifyRef.current = false;
      return;
    }
    const currentState = willDelete
      ? EditState.DELETE
      : poll.id < 0
        ? EditState.CREATE
        : dirty
          ? EditState.UPDATE
          : EditState.NONE;
    updatePollRef.current?.(draft, currentState);
  }, [draft, dirty, willDelete, editable, poll.id]);

  const handleQuestionChange = useCallback(
    (question: string) => {
      const trimmed = trimRunningStringSingleLine(question);
      setQuestionText(trimmed);
      setField("question", trimmed);
    },
    [setField]
  );

  const handleDescriptionChange = useCallback(
    (description: string) => {
      const trimmed = trimRunningStringMultiLine(description);
      setDescriptionText(trimmed);
      setField(
        "description",
        `${trimmed}\n${descriptionAdditionalText}`.trim() || null
      );
    },
    [setField, descriptionAdditionalText]
  );

  const handleDescriptionAdditionalChange = useCallback(
    (descriptionAdditional: string) => {
      const trimmed = trimRunningStringMultiLine(descriptionAdditional);
      setDescriptionAdditionalText(trimmed);
      setField(
        "description",
        `${descriptionText}\n${trimmed}`.trim() || null
      );
    },
    [setField, descriptionText]
  );

  const handleImageUrlChange = useCallback(
    (url: string) => {
      const cleaned = cleanUrlSafeString(url);
      setImageUrl(cleaned);
      setImageError(false);
      setField("image", cleaned || null);
    },
    [setField]
  );

  const handleTagChange = useCallback(
    (newTag: Tag | undefined) => {
      setCurrentTagId(newTag?.tag ?? 0);
      setField("tag", newTag?.tag ?? 0);
    },
    [setField]
  );

  const handleChoicesChange = useCallback(
    (newChoices: Poll["choices"]) => {
      setField("choices", newChoices);
    },
    [setField]
  );

  const handleTimeChange = useCallback(
    (newDateTime: Poll["start_time"]) => {
      setField("start_time", newDateTime);
    },
    [setField]
  );

  const handleEndTimeChange = useCallback(
    (newEndDateTime: Poll["end_time"]) => {
      setField("end_time", newEndDateTime);
    },
    [setField]
  );

  const handleThreadQuestionChange = useCallback(
    (newThreadQuestion: string) => {
      setThreadQuestion(newThreadQuestion);
      setField("thread_question", newThreadQuestion || null);
    },
    [setField]
  );

  const handleShowVotingChange = useCallback(
    (checked: boolean) => {
      setField("show_voting", checked);
    },
    [setField]
  );

  const handleWillDeleteChange = useCallback(
    (newWillDelete: boolean) => {
      setWillDelete(newWillDelete);
    },
    []
  );

  const handleVotesChange = useCallback((newVotes: number[] | null | undefined) => {
    setVotes(newVotes || []);
  }, []);

  const colorRgb = currentTag?.colour
    ? [
        (currentTag.colour >> 16) & 0xff, // Red
        (currentTag.colour >> 8) & 0xff, // Green
        currentTag.colour & 0xff, // Blue
      ].join(", ")
    : undefined;

  return (
    <CardBox
      direction="column"
      gap="3"
      align="center"
      justify="start"
      $color={colorRgb}
      $state={state}
    >
      <PollCardHeader
        poll={{
          ...poll,
          total_votes: totalVotes,
          start_time: draft.start_time,
          end_time: draft.end_time,
        }}
        tag={editable ? currentTag : tag}
        setTag={editable ? handleTagChange : undefined}
        guild={guild}
        votes={votes}
        editable={editable}
        handleTimeChange={editable ? handleTimeChange : undefined}
        handleEndTimeChange={editable ? handleEndTimeChange : undefined}
        description={descriptionAdditionalText}
        handleDescriptionChange={
          editable ? handleDescriptionAdditionalChange : undefined
        }
      />

      <CardTitleBlock direction="column" gap="1" align="start">
        {editable ? (
          <>
            <Flex
              direction="row"
              gap="2"
              align="start"
              justify="start"
              style={{ width: "100%" }}
            >
              <QuestionEditable
                $isMobile={isMobile}
                placeholder="Question"
                value={questionText}
                onChange={(e) => handleQuestionChange(e.target.value)}
                onBlur={(e) => handleQuestionChange(e.target.value.trim())}
              />
              {!poll.published ? (
                <Button
                  variant="ghost"
                  onClick={() => handleWillDeleteChange(!willDelete)}
                >
                  {!willDelete ? <Trash2 size={30} /> : <Undo />}
                </Button>
              ) : null}
            </Flex>
            <DescriptionEditable
              placeholder="Description"
              value={descriptionText}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              onBlur={(e) => handleDescriptionChange(e.target.value.trim())}
            />
          </>
        ) : (
          <>
            <Question $isMobile={isMobile}>{poll.question}</Question>
            {filteredDescription && (
              <MarkdownDescription
                text={filteredDescription}
                size="2"
                align="left"
                editable={editable}
              />
            )}
          </>
        )}
      </CardTitleBlock>

      <Choices
        poll={revealedVotes ? { ...poll, votes: revealedVotes } : poll}
        tag={editable ? currentTag : tag}
        votes={revealedVotes ?? votes}
        setVotes={handleVotesChange}
        userVote={userVote}
        setUserVote={setUserVote}
        editable={editable}
        handleChoicesChange={editable ? handleChoicesChange : undefined}
        showVotes={showVotes}
        managerVotesRevealed={!!revealedVotes}
        setTotalVotes={setTotalVotes}
      />

      <PollControls
        poll={{
          ...poll,
          thread_question: threadQuestion,
          show_voting: editable ? draft.show_voting : poll.show_voting,
        }}
        showVotes={showVotes}
        setShowVotes={setShowVotes}
        editing={editable}
        onManagerVotesFetched={setRevealedVotes}
        onThreadQuestionChange={
          editable ? handleThreadQuestionChange : undefined
        }
        onShowVotingChange={editable ? handleShowVotingChange : undefined}
      />

      {imageUrl && (
        <ImageContainer>
          {!imageError ? (
            <PollImage
              src={imageUrl}
              alt={poll.question}
              onError={() => setImageError(true)}
              onLoad={() => setImageError(false)}
            />
          ) : !editable ? (
            <Flex align="center" justify="center" style={{ padding: "1rem" }}>
              <ImageOff size={48} color="var(--gray-10)" />
            </Flex>
          ) : null}
        </ImageContainer>
      )}

      {editable && (
        <ImageUrlInput
          type="text"
          placeholder="Image URL"
          size="2"
          value={imageUrl}
          onChange={(e) => handleImageUrlChange(e.target.value)}
          onBlur={(e) => handleImageUrlChange(e.target.value.trim())}
        >
          <TextField.Slot>
            {!imageError ? <Image /> : <ImageOff />}
          </TextField.Slot>
        </ImageUrlInput>
      )}
    </CardBox>
  );
}

export function PollCardSkeleton() {
  const isMobile = useIsMobile();

  return (
    <CardBox direction="column" gap="3" align="center" justify="start">
      <PollCardHeaderSkeleton />

      <CardTitleBlock direction="column" gap="1" align="start">
        <Question $isMobile={isMobile}>
          <Skeleton>
            <span style={{ opacity: 0 }}>
              {isMobile
                ? "Loading poll question..."
                : "Loading poll question content..."}
            </span>
          </Skeleton>
        </Question>
        <Skeleton>
          <MarkdownDescription text="Loading..." size="2" align="left" />
        </Skeleton>
      </CardTitleBlock>

      <ChoicesSkeleton />

      <ImageContainer>
        <PollImageSkeleton />
      </ImageContainer>
    </CardBox>
  );
}

export function NewPollButton({
  onClick,
  onImport,
}: {
  onClick?: () => void;
  onImport?: (polls: Array<Partial<Poll>>) => void;
}) {
  return (
    <NewPollButtonWrapper
      direction="row"
      gap="2"
      align="center"
      justify="center"
    >
      <NewPollButtonManual variant="surface" size="3" onClick={onClick}>
        <MessageSquarePlus />
        Create a new poll
      </NewPollButtonManual>

      <Tooltip content="Import from clipboard">
        <ImportFromClipboardButton onParsed={(p) => onImport?.(p)} />
      </Tooltip>
    </NewPollButtonWrapper>
  );
}
