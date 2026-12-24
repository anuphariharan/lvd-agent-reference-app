// L2: fee arithmetic. Both getFees and renewLoan need it, and tools may not import
// each other (A5), so the shared part sinks to here.
import { LATE_FEE_CAP_CENTS, LATE_FEE_CENTS_PER_DAY } from "@schema/constants";
import type { Fees, Loan } from "@schema/loans";
import { daysBetween } from "./dates";

export function lateFee(dueDate: string, today: string): number {
  const daysLate = Math.max(0, daysBetween(dueDate, today));
  return Math.min(daysLate * LATE_FEE_CENTS_PER_DAY, LATE_FEE_CAP_CENTS);
}

export function totalFees(loans: Loan[], unpaid: Fees["items"], today: string): Fees {
  const accruing = loans
    .map((loan) => ({ description: `Late: ${loan.title}`, cents: lateFee(loan.dueDate, today) }))
    .filter((item) => item.cents > 0);
  const items = [...unpaid, ...accruing];
  return { totalCents: items.reduce((sum, item) => sum + item.cents, 0), items };
}

export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
