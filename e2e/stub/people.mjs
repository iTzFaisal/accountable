// The made-up people the stand-in for Supabase Auth knows. Nothing here is a
// real account: the addresses use the reserved `.test` domain.

export const PASSWORD = "stand-in-password";

// The first person is the one the end-to-end tests sign in as by default.
export const PEOPLE = [
  { id: "6f1c2a4e-3b7d-4c8e-9a10-1b2c3d4e5f60", email: "ana.rivers@team.test" },
  { id: "8a2d3b5f-4c8e-4d9f-8b21-2c3d4e5f6a71", email: "ben.ward@team.test" },
  { id: "9b3e4c6a-5d9f-4eaa-9c32-3d4e5f6a7b82", email: "cleo.hart@team.test" },
];

// Password sign-in for this address always answers 429, so tests can show
// the "too many tries" message.
export const TOO_MANY_TRIES_EMAIL = "too.many@team.test";

export const STUB_PUBLISHABLE_KEY = "sb_publishable_stand_in";
