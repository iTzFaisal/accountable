export const queryKeys = {
  meta: ["meta"] as const,
  dashboard: ["dashboard"] as const,
  pipeline: ["pipeline"] as const,
  organizations: (params: Record<string, unknown> = {}) =>
    ["organizations", params] as const,
  organization: (id: number) => ["organization", id] as const,
  organizationDeletion: (id: number) =>
    ["organization", id, "deletion"] as const,
  contacts: (params: Record<string, unknown> = {}) => ["contacts", params] as const,
  contact: (id: number) => ["contact", id] as const,
  contactDeletion: (id: number) => ["contact", id, "deletion"] as const,
  deals: (params: Record<string, unknown> = {}) => ["deals", params] as const,
  deal: (id: number) => ["deal", id] as const,
  dealDeletion: (id: number) => ["deal", id, "deletion"] as const,
};
