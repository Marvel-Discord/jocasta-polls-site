import { getTags, createTag, updateTag } from "@/api/polls/tags";
import { apiErrorMessage } from "@/api/errors";
import type { Tag } from "@/types/jocasta";
import { createContext, useContext, useEffect, useState } from "react";
import { createLogger } from "@/utils/logger";

const logger = createLogger("TagContext");

interface TagContextType {
  tags: Record<number, Tag>;
  tagsOrder: number[];
  createNewTag: (
    tagData: Omit<Tag, "tag">
  ) => Promise<{ success: boolean; tag?: Tag; message?: string }>;
  updateExistingTag: (
    tagId: number,
    changes: Partial<Omit<Tag, "tag">>
  ) => Promise<{ success: boolean; tag?: Tag; message?: string }>;
}

export const TagContext = createContext<TagContextType>({
  tags: {},
  tagsOrder: [],
  createNewTag: async () => ({ success: false }),
  updateExistingTag: async () => ({ success: false }),
});

interface TagProviderProps {
  children: React.ReactNode;
}

export const TagProvider = ({ children }: TagProviderProps) => {
  const [tags, setTags] = useState<Record<number, Tag>>({});
  const [tagsOrder, setTagsOrder] = useState<number[]>([]);

  const createNewTag = async (
    tagData: Omit<Tag, "tag">
  ): Promise<{ success: boolean; tag?: Tag; message?: string }> => {
    try {
      const newTag = await createTag(tagData);

      // Add the new tag to local state
      setTags((prev) => ({
        ...prev,
        [newTag.tag]: newTag,
      }));
      setTagsOrder((prev) => [...prev, newTag.tag]);

      return {
        success: true,
        tag: newTag,
        message: "Tag created successfully!",
      };
    } catch (error) {
      logger.error("Failed to create tag:", error);
      return {
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to create tag",
      };
    }
  };

  const updateExistingTag = async (
    tagId: number,
    changes: Partial<Omit<Tag, "tag">>
  ): Promise<{ success: boolean; tag?: Tag; message?: string }> => {
    try {
      const updated = await updateTag(tagId, changes);

      // Merge the server's view into local state
      setTags((prev) => ({
        ...prev,
        [updated.tag]: updated,
      }));
      setTagsOrder((prev) =>
        prev.includes(updated.tag) ? prev : [...prev, updated.tag]
      );

      return {
        success: true,
        tag: updated,
        message: "Tag updated successfully!",
      };
    } catch (error) {
      logger.error("Failed to update tag:", error);
      return {
        success: false,
        message: apiErrorMessage(error, "Failed to update tag"),
      };
    }
  };

  const fetchTags = async () => {
    try {
      const response = await getTags();
      const tags: Record<number, Tag> = Object.fromEntries(
        response.map((tag) => [tag.tag, tag])
      );
      const tagsOrder: number[] = response.map((tag) => tag.tag);
      setTags(tags);
      setTagsOrder(tagsOrder);
    } catch (err) {
      logger.error("Failed to fetch tags:", err);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: On load
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
    fetchTags();
  }, []);

  return (
    <TagContext.Provider
      value={{
        tags,
        tagsOrder,
        createNewTag,
        updateExistingTag,
      }}
    >
      {children}
    </TagContext.Provider>
  );
};

export const useTagContext = () => useContext(TagContext);
