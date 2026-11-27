import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import type { SearchResults } from "./types";

/**
 * Each text has its own cache entry, so a slow reply for older text lands in
 * its own entry and never replaces the newer results on screen (SR5). The
 * last results stay as placeholder data while the next search loads.
 */
export function useSearch(q: string) {
  return useQuery({
    queryKey: queryKeys.search(q),
    queryFn: () => apiRequest<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q !== "",
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
