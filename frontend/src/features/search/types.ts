/** One record found by `GET /api/search`. */
export interface SearchHit {
  id: number;
  name: string;
  /** Industry, organization, or organization and stage; null when there is nothing to show. */
  detail: string | null;
}

export interface SearchGroup {
  items: SearchHit[];
  has_more: boolean;
}

export interface SearchResults {
  organizations: SearchGroup;
  contacts: SearchGroup;
  deals: SearchGroup;
}

export type SearchSection = keyof SearchResults;

/** The order the groups appear in (3.6). */
export const SEARCH_SECTIONS: readonly SearchSection[] = ["organizations", "contacts", "deals"];
