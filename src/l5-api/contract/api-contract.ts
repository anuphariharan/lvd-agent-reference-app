// L5 published contract: the only part of this layer the UI may import (A6).
// It imports nothing above L2, so it carries no implementation into the browser.
import type { Fees, Loan, RenewResult } from "@schema/loans";

export const API = {
  loans: "/api/loans",
  fees: "/api/fees",
  chat: "/api/chat",
  renew: (loanId: string) => `/api/loans/${encodeURIComponent(loanId)}/renew`,
} as const;

export interface LoansResponse {
  loans: Loan[];
}
export type FeesResponse = Fees;
export type RenewResponse = RenewResult;
/** POST chat answers with one AgentEvent (L1) as JSON per line. */
export interface ErrorResponse {
  error: string;
}
