// L4: a use case. REST and MCP both call it, so neither can grow its own version.
import type { Library } from "@resources/library";
import type { Loan } from "@schema/loans";

export function listLoans(library: Library, memberId: string): Loan[] {
  return library.listLoans(memberId);
}
