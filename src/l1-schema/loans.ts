// L1: the shapes every layer shares. Data only, so anything may import it.
import { z } from "zod";

export const LoanSchema = z.object({
  id: z.string(),
  memberId: z.string(),
  bookId: z.string(),
  title: z.string(),
  author: z.string(),
  dueDate: z.iso.date(),
  renewalCount: z.number().int().nonnegative(),
});
export type Loan = z.infer<typeof LoanSchema>;

export const FeesSchema = z.object({
  totalCents: z.number().int().nonnegative(),
  items: z.array(z.object({ description: z.string(), cents: z.number().int() })),
});
export type Fees = z.infer<typeof FeesSchema>;

export const RenewLoanInputSchema = z.object({ loanId: z.string().min(1) });

export type RefusalReason = "not_found" | "fees_owed" | "hold" | "renewal_limit";

export type RenewResult =
  | { ok: true; loan: Loan }
  | { ok: false; loanId: string; reason: RefusalReason; message: string };
