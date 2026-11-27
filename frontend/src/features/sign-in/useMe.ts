import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../api/client";
import { queryKeys } from "../../api/queryKeys";

/** The signed-in person, as the backend reads them from their token. */
export interface Me {
  id: string;
  email: string;
  name: string;
  initials: string;
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiRequest<Me>("/me"),
    staleTime: Infinity,
  });
}
