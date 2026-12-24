// L6: how the tools are described to agents. Each handler only hands the call to L4.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Library } from "@resources/library";
import { RenewLoanInputSchema } from "@schema/loans";
import { getFees } from "@tools/get-fees";
import { listLoans } from "@tools/list-loans";
import { renewLoan } from "@tools/renew-loan";

const reply = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });

export function registerTools(server: McpServer, library: Library, memberId: string): void {
  server.registerTool(
    "list_loans",
    { description: "List the books the member has out, with due dates and loan ids.", inputSchema: z.object({}) },
    async () => reply({ loans: listLoans(library, memberId) }),
  );
  server.registerTool(
    "get_fees",
    { description: "Get what the member owes, in cents, with each item.", inputSchema: z.object({}) },
    async () => reply(getFees(library, memberId)),
  );
  server.registerTool(
    "renew_loan",
    { description: "Try to renew one loan. A refusal comes back with its reason.", inputSchema: RenewLoanInputSchema },
    async ({ loanId }) => reply(renewLoan(library, memberId, loanId)),
  );
}
