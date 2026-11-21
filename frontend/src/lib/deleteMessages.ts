import type {
  ContactDeletion,
  DealDeletion,
  OrganizationDeletion,
} from "../api/types";

function count(value: number, singular: string, plural = `${singular}s`): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

function joinParts(parts: string[]): string {
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

function unlinkedSentence(deals: { name: string }[]): string {
  if (deals.length === 0) return "";
  const countText = count(deals.length, "deal");
  const names = deals.map((deal) => deal.name);
  let nameText: string;
  if (names.length <= 3) {
    nameText = joinParts(names);
  } else {
    nameText = `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
  }
  return `It also leaves ${countText} without a main contact: ${nameText}.`;
}

function sentence(first: string, second: string): string {
  return second ? `${first} ${second}` : first;
}

export function organizationDeleteMessage(preview: OrganizationDeletion): string {
  const parts: string[] = [];
  if (preview.contacts > 0) parts.push(count(preview.contacts, "contact"));
  if (preview.deals > 0) parts.push(count(preview.deals, "deal"));
  if (preview.activities > 0) parts.push(count(preview.activities, "activity", "activities"));
  const first =
    parts.length === 0
      ? "This deletes this organization."
      : `This deletes ${joinParts(parts)}.`;
  return sentence(first, unlinkedSentence(preview.unlinked_deals));
}

export function contactDeleteMessage(preview: ContactDeletion): string {
  const first =
    preview.activities > 0
      ? `This deletes ${count(preview.activities, "activity", "activities")}.`
      : "This deletes this contact.";
  return sentence(first, unlinkedSentence(preview.unlinked_deals));
}

export function dealDeleteMessage(preview: DealDeletion): string {
  return preview.activities > 0
    ? `This deletes ${count(preview.activities, "activity", "activities")}.`
    : "This deletes this deal.";
}

export function activityDeleteMessage(): string {
  return "Delete this activity? This cannot be undone.";
}
