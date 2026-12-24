// L4: every renewal rule lives in this file and nowhere else.
import type { Library } from "@resources/library";
import { LOAN_PERIOD_DAYS, MAX_RENEWALS } from "@schema/constants";
import type { Loan, RefusalReason, RenewResult } from "@schema/loans";
import { addDays } from "@utils/dates";
import { formatCents, totalFees } from "@utils/fees";

export function renewLoan(library: Library, memberId: string, loanId: string): RenewResult {
  const refuse = (reason: RefusalReason, message: string): RenewResult => ({ ok: false, loanId, reason, message });

  const loans = library.listLoans(memberId);
  const loan: Loan | undefined = loans.find((l) => l.id === loanId);
  if (!loan) return refuse("not_found", "That loan is not on your account.");

  const { totalCents } = totalFees(loans, library.listUnpaidFees(memberId), library.today());
  if (totalCents > 0) return refuse("fees_owed", `You owe ${formatCents(totalCents)} in fees.`);
  if (library.isHeldByAnother(loan.bookId, memberId)) return refuse("hold", "Another member is waiting for it.");
  if (loan.renewalCount >= MAX_RENEWALS) return refuse("renewal_limit", "It has reached its renewal limit.");

  const renewed = { ...loan, dueDate: addDays(loan.dueDate, LOAN_PERIOD_DAYS), renewalCount: loan.renewalCount + 1 };
  library.saveRenewal(renewed.id, renewed.dueDate, renewed.renewalCount);
  return { ok: true, loan: renewed };
}
