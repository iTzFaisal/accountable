import { describe, expect, it } from "vitest";
import {
  activityDeleteMessage,
  contactDeleteMessage,
  dealDeleteMessage,
  organizationDeleteMessage,
} from "./deleteMessages";
import type {
  ContactDeletion,
  DealDeletion,
  OrganizationDeletion,
} from "../api/types";

const organizationPreview = (
  overrides: Partial<OrganizationDeletion> = {},
): OrganizationDeletion => ({
  organization: { id: 1, name: "Northwind" },
  contacts: 3,
  deals: 4,
  activities: 9,
  unlinked_deals: [
    { id: 1, name: "Fleet upgrade" },
    { id: 2, name: "Route planning" },
  ],
  ...overrides,
});

const contactPreview = (
  overrides: Partial<ContactDeletion> = {},
): ContactDeletion => ({
  contact: { id: 1, name: "Priya" },
  activities: 5,
  unlinked_deals: [{ id: 1, name: "Fleet upgrade" }],
  ...overrides,
});

const dealPreview = (activities: number): DealDeletion => ({
  deal: { id: 1 } as DealDeletion["deal"],
  activities,
});

describe("organizationDeleteMessage", () => {
  it("names the records and the deals left without a main contact", () => {
    expect(organizationDeleteMessage(organizationPreview())).toBe(
      "This deletes 3 contacts, 4 deals and 9 activities. It also leaves 2 deals without a main contact: Fleet upgrade and Route planning.",
    );
  });

  it("handles singular counts", () => {
    expect(
      organizationDeleteMessage(
        organizationPreview({
          contacts: 1,
          deals: 0,
          activities: 1,
          unlinked_deals: [{ id: 1, name: "Fleet upgrade" }],
        }),
      ),
    ).toBe(
      "This deletes 1 contact and 1 activity. It also leaves 1 deal without a main contact: Fleet upgrade.",
    );
  });

  it("uses only the first sentence when nothing is unlinked", () => {
    expect(
      organizationDeleteMessage(organizationPreview({ unlinked_deals: [] })),
    ).toBe("This deletes 3 contacts, 4 deals and 9 activities.");
  });

  it("shortens more than three names with and N more", () => {
    expect(
      organizationDeleteMessage(
        organizationPreview({
          deals: 0,
          contacts: 0,
          activities: 0,
          unlinked_deals: [
            { id: 1, name: "Alpha" },
            { id: 2, name: "Beta" },
            { id: 3, name: "Gamma" },
            { id: 4, name: "Delta" },
          ],
        }),
      ),
    ).toBe(
      "This deletes this organization. It also leaves 4 deals without a main contact: Alpha, Beta, Gamma and 1 more.",
    );
  });
});

describe("contactDeleteMessage", () => {
  it("gives the activity count and the unlinked deal", () => {
    expect(contactDeleteMessage(contactPreview())).toBe(
      "This deletes 5 activities. It also leaves 1 deal without a main contact: Fleet upgrade.",
    );
  });

  it("handles a contact with no activity", () => {
    expect(
      contactDeleteMessage(contactPreview({ activities: 0, unlinked_deals: [] })),
    ).toBe("This deletes this contact.");
  });

  it("names one, two and three unlinked deals", () => {
    const names = [
      { id: 1, name: "Alpha" },
      { id: 2, name: "Beta" },
      { id: 3, name: "Gamma" },
    ];
    expect(
      contactDeleteMessage(
        contactPreview({ activities: 1, unlinked_deals: names.slice(0, 1) }),
      ),
    ).toContain("Alpha.");
    expect(
      contactDeleteMessage(
        contactPreview({ activities: 1, unlinked_deals: names.slice(0, 2) }),
      ),
    ).toContain("Alpha and Beta.");
    expect(
      contactDeleteMessage(
        contactPreview({ activities: 1, unlinked_deals: names }),
      ),
    ).toContain("Alpha, Beta and Gamma.");
  });
});

describe("dealDeleteMessage", () => {
  it("gives the activity count only", () => {
    expect(dealDeleteMessage(dealPreview(3))).toBe("This deletes 3 activities.");
    expect(dealDeleteMessage(dealPreview(1))).toBe("This deletes 1 activity.");
    expect(dealDeleteMessage(dealPreview(0))).toBe("This deletes this deal.");
  });
});

describe("activityDeleteMessage", () => {
  it("is the single activity confirmation", () => {
    expect(activityDeleteMessage()).toBe(
      "Delete this activity? This cannot be undone.",
    );
  });
});
