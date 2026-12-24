// L4: what a member owes is a business question, so it is answered here.
import type { Library } from "@resources/library";
import type { Fees } from "@schema/loans";
import { totalFees } from "@utils/fees";

export function getFees(library: Library, memberId: string): Fees {
  return totalFees(library.listLoans(memberId), library.listUnpaidFees(memberId), library.today());
}
