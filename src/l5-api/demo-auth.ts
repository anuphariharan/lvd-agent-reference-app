// L5: who is calling is a protocol concern. A fixed demo token, not real security.
import type { IncomingMessage } from "node:http";
import type { Library } from "@resources/library";

export function authenticate(library: Library, req: IncomingMessage) {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
  const memberId = token && library.findMemberIdByToken(token);
  return memberId ? { memberId, token } : undefined;
}
