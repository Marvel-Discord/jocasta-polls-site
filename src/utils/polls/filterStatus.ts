import { FilterState } from "@/types/states";

export type FilterStatus =
  | "all"
  | "voted"
  | "unvoted"
  | "published"
  | "unpublished";

const filterStatusByState: Record<FilterState, FilterStatus> = {
  [FilterState.ALL]: "all",
  [FilterState.HAS_VOTED]: "voted",
  [FilterState.NOT_VOTED]: "unvoted",
  [FilterState.PUBLISHED]: "published",
  [FilterState.UNPUBLISHED]: "unpublished",
};

const filterStateByStatus = Object.fromEntries(
  Object.entries(filterStatusByState).map(([state, status]) => [
    status,
    state as FilterState,
  ])
) as Record<FilterStatus, FilterState>;

export function filterStateToStatus(state: FilterState): FilterStatus {
  return filterStatusByState[state];
}

export function parseFilterStatusParam(
  status: string | null,
  legacyHasVoted: string | null
): FilterState {
  if (status !== null) {
    return filterStateByStatus[status as FilterStatus] ?? FilterState.ALL;
  }

  if (legacyHasVoted === "true") {
    return FilterState.HAS_VOTED;
  }

  if (legacyHasVoted === "false") {
    return FilterState.NOT_VOTED;
  }

  return FilterState.ALL;
}
