// L5: translates HTTP to tool calls and back. It decides nothing.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Library } from "@resources/library";
import { ChatRequestSchema, type AgentEvent } from "@schema/agent-events";
import { RenewLoanInputSchema } from "@schema/loans";
import { getFees } from "@tools/get-fees";
import { listLoans } from "@tools/list-loans";
import { renewLoan } from "@tools/renew-loan";
import { API } from "./contract/api-contract";
import { authenticate } from "./demo-auth";

/** The agent lives above this layer, so it is handed in rather than imported. */
export type ChatRunner = (token: string, message: string, emit: (event: AgentEvent) => void) => Promise<void>;

async function readJson(req: IncomingMessage): Promise<unknown> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) return undefined;
  }
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

const send = (res: ServerResponse, status: number, body: unknown) =>
  void res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

export function createApiHandler(library: Library, chat: ChatRunner) {
  /** Resolves to false when the path is not part of the API. */
  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    if (!path.startsWith("/api/")) return false;

    const caller = authenticate(library, req);
    if (!caller) return send(res, 401, { error: "Sign in first." }), true;
    const route = `${req.method} ${path}`;
    const renewId = /^POST \/api\/loans\/([^/]+)\/renew$/.exec(route)?.[1];

    if (route === `GET ${API.loans}`) send(res, 200, { loans: listLoans(library, caller.memberId) });
    else if (route === `GET ${API.fees}`) send(res, 200, getFees(library, caller.memberId));
    else if (renewId) {
      const input = RenewLoanInputSchema.safeParse({ loanId: renewId });
      if (!input.success) send(res, 400, { error: "Missing loan id." });
      // A refusal is a normal answer, not a transport error.
      else send(res, 200, renewLoan(library, caller.memberId, input.data.loanId));
    } else if (route === `POST ${API.chat}`) {
      const input = ChatRequestSchema.safeParse(await readJson(req));
      if (!input.success) return send(res, 400, { error: "Send a message of 1 to 500 characters." }), true;
      res.writeHead(200, { "content-type": "application/x-ndjson" });
      await chat(caller.token, input.data.message, (event) => res.write(`${JSON.stringify(event)}\n`));
      res.end();
    } else send(res, 404, { error: "Not found." });
    return true;
  };
}
