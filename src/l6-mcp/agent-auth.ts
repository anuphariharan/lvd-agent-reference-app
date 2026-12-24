// L6: an agent acts for one signed-in member, fixed when it connects. No tool takes a
// member id, so a model cannot ask about anyone else.
import type { Library } from "@resources/library";

export function authenticateAgent(library: Library, token: string): string {
  const memberId = library.findMemberIdByToken(token);
  if (!memberId) throw new Error("Unknown agent token.");
  return memberId;
}
