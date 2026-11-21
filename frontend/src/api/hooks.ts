import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "./client";
import { todayLocal } from "../lib/dates";
import { queryKeys } from "./queryKeys";
import type {
  Contact,
  ListEnvelope,
  Meta,
  Organization,
} from "./types";

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const first = await apiRequest<ListEnvelope<T>>(`${path}?page=1`);
  const items = [...first.items];
  for (let page = 2; page <= first.pages; page += 1) {
    const next = await apiRequest<ListEnvelope<T>>(`${path}?page=${page}`);
    items.push(...next.items);
  }
  return items;
}

export function useMeta() {
  return useQuery({
    queryKey: queryKeys.meta,
    queryFn: () => apiRequest<Meta>("/meta"),
  });
}

export function useToday(): string {
  const { data } = useMeta();
  return data?.today ?? todayLocal();
}

export function useAllOrganizations() {
  return useQuery({
    queryKey: ["organizations", "all"],
    queryFn: () => fetchAllPages<Organization>("/organizations"),
  });
}

export function useAllContacts() {
  return useQuery({
    queryKey: ["contacts", "all"],
    queryFn: () => fetchAllPages<Contact>("/contacts"),
  });
}
