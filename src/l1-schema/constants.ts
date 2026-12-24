// L1: lending policy as plain values, the slowest-changing facts in the app.
export const LATE_FEE_CENTS_PER_DAY = 40;
export const LATE_FEE_CAP_CENTS = 1000;
export const LOAN_PERIOD_DAYS = 14;
export const MAX_RENEWALS = 2;

// Made-up members for the demo sign-in. These tokens are not secrets.
export const DEMO_MEMBERS = [
  { id: "m1", name: "Robin Vale", token: "demo-robin" },
  { id: "m2", name: "Sam Okafor", token: "demo-sam" },
] as const;
