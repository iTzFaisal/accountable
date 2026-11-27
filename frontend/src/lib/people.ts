import type { PersonRef } from "../api/types";

/**
 * The name shown after "Added by". The sample data's person is already named
 * "Sample data"; a record made before sign-in has no person (BR19, BR20).
 */
export function addedByLabel(person: PersonRef | null): string {
  return person?.name ?? "Before sign-in";
}
