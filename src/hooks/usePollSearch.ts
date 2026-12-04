import { useState, useCallback, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FilterState, SortOrder } from "@/types/states";
import { PollSearchType, updateUrlParameters } from "@/utils";
import {
  filterStateToStatus,
  parseFilterStatusParam,
} from "@/utils/polls";
import { usePollsSearchContext } from "@/contexts/SearchContext";

const ID_SEARCH_PREFIX_PATTERN = /^id:\s*/i;

function stripIdSearchPrefix(value: string): string | null {
  const trimmed = value.trim();
  return ID_SEARCH_PREFIX_PATTERN.test(trimmed)
    ? trimmed.replace(ID_SEARCH_PREFIX_PATTERN, "")
    : null;
}

export function usePollSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pollsContext = usePollsSearchContext();

  const [searchType, setSearchType] = useState<PollSearchType>(() => {
    const typeParam = searchParams.get("type");
    return Object.values(PollSearchType).includes(typeParam as PollSearchType)
      ? (typeParam as PollSearchType)
      : PollSearchType.SEARCH;
  });

  const [searchValue, setSearchValue] = useState<string>(() => {
    const rawSearch = searchParams.get("search") || "";
    if (searchType === PollSearchType.ID) {
      const stripped = stripIdSearchPrefix(rawSearch);
      if (stripped !== null) {
        return stripped;
      }
    }
    return rawSearch;
  });
  const [selectedTag, setSelectedTag] = useState<number | null>(
    Number(searchParams.get("tag")) || null
  );

  const [filterState, setFilterState] = useState<FilterState>(() =>
    parseFilterStatusParam(
      searchParams.get("status"),
      searchParams.get("hasVoted")
    )
  );

  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    const sortParam = searchParams.get("order");
    return Object.values(SortOrder).includes(sortParam as SortOrder)
      ? (sortParam as SortOrder)
      : SortOrder.NEWEST;
  });

  const handleSearch = useCallback(
    (value: string, newSearchType?: PollSearchType) => {
      if (newSearchType !== undefined) {
        setSearchType(newSearchType);
      }

      const strippedValue = stripIdSearchPrefix(value);
      if (strippedValue !== null) {
        setSearchType(PollSearchType.ID);
        setSearchValue(strippedValue);
      } else {
        setSearchValue(value);
      }

      const typeToSet =
        strippedValue !== null
          ? PollSearchType.ID
          : newSearchType || searchType;
      const valueToWrite =
        strippedValue !== null ? strippedValue : value;
      const fullValue = (
        typeToSet === PollSearchType.ID
          ? `id: ${valueToWrite}`
          : value
      ).trim();

      updateUrlParameters(router, searchParams, {
        search: fullValue !== "" ? fullValue : null,
        type: typeToSet === PollSearchType.SEARCH ? null : typeToSet,
      });
    },
    [router, searchParams, searchType]
  );

  const handleTagSelect = useCallback(
    (value: string) => {
      setSelectedTag(value === "all" ? null : Number(value));
      updateUrlParameters(router, searchParams, {
        tag: value === "all" ? null : Number(value),
      });
    },
    [router, searchParams]
  );

  const updateFilterState = useCallback(
    (newFilterState: FilterState) => {
      setFilterState(newFilterState);

      const status = filterStateToStatus(newFilterState);

      updateUrlParameters(router, searchParams, {
        status: status === "all" ? null : status,
        hasVoted: null,
      });
    },
    [router, searchParams]
  );

  const updateSortOrder = useCallback(
    (newSortOrder: SortOrder) => {
      setSortOrder(newSortOrder);
      updateUrlParameters(router, searchParams, {
        order: newSortOrder === SortOrder.NEWEST ? null : newSortOrder,
      });
    },
    [router, searchParams]
  );

  // Programmatic search function that sets search value and triggers search
  const setSearchToUser = useCallback(
    (username: string) => {
      setSearchValue(username);
      setSearchType(PollSearchType.SEARCH);
      handleSearch(username, PollSearchType.SEARCH);
    },
    [handleSearch]
  );

  // Sync with context when it changes
  useEffect(() => {
    if (pollsContext._triggerSearch) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing, copied from marvel-discord-site
      setSearchValue(pollsContext.searchValue);
      setSearchType(pollsContext.searchType);
      handleSearch(pollsContext.searchValue, pollsContext.searchType);
      pollsContext._setTriggerSearch(false);
    }
  }, [
    pollsContext._triggerSearch,
    pollsContext.searchValue,
    pollsContext.searchType,
    handleSearch,
    pollsContext._setTriggerSearch,
  ]);

  return {
    searchValue,
    setSearchValue,
    searchType,
    setSearchType,
    selectedTag,
    setSelectedTag,
    filterState,
    setFilterState: updateFilterState,
    sortOrder,
    setSortOrder: updateSortOrder,
    handleSearch,
    handleTagSelect,
    setSearchToUser, // New programmatic method
  };
}
