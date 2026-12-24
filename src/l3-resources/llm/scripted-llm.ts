// L3: a stand-in model for running without an API key. It reads tool results like a
// real model would, but follows a fixed script and decides nothing about eligibility.
import type { Fees, Loan, RenewResult } from "@schema/loans";
import { formatDueDate } from "@utils/dates";
import { formatCents } from "@utils/fees";
import type { LlmClient, LlmMessage, LlmReply, LlmToolCall } from "./llm-client";

type Intent = "renew" | "fees" | "loans" | "help";

function intentOf(text: string): Intent {
  if (/renew/i.test(text)) return "renew";
  if (/fee|fine|owe/i.test(text)) return "fees";
  if (/book|loan|out|due/i.test(text)) return "loans";
  return "help";
}

/** Pairs each earlier tool call with the parsed result it got. */
function history(messages: LlmMessage[]) {
  const names = new Map<string, string>();
  const results: { name: string; data: unknown }[] = [];
  for (const message of messages) {
    if (message.role === "assistant") message.toolCalls.forEach((c) => names.set(c.id, c.name));
    if (message.role === "tool")
      for (const r of message.results) {
        if (r.isError) throw new Error(r.content);
        results.push({ name: names.get(r.callId)!, data: JSON.parse(r.content) });
      }
  }
  return <T>(name: string) => results.filter((r) => r.name === name).map((r) => r.data as T);
}

const call = (name: string, input: Record<string, unknown> = {}): LlmToolCall => ({
  id: `${name}:${input.loanId ?? ""}`,
  name,
  input,
});
const calls = (...toolCalls: LlmToolCall[]): LlmReply => ({ text: "", toolCalls });
const say = (text: string): LlmReply => ({ text, toolCalls: [] });

function nextStep(messages: LlmMessage[]): LlmReply {
  const question = messages.find((m) => m.role === "user")!;
  const intent = intentOf(question.text);
  const resultsOf = history(messages);
  const [loans] = resultsOf<{ loans: Loan[] }>("list_loans");
  const [fees] = resultsOf<Fees>("get_fees");

  if (intent === "help") return say("I can list your books, check late fees, or renew everything I can.");

  if (intent === "fees") {
    if (!fees) return calls(call("get_fees"));
    if (!fees.totalCents) return say("You don't owe anything.");
    const lines = fees.items.map((i) => `- ${i.description}: ${formatCents(i.cents)}`);
    return say(`You owe ${formatCents(fees.totalCents)}:\n${lines.join("\n")}`);
  }

  if (!loans) return calls(call("list_loans"));
  const titles = new Map(loans.loans.map((l) => [l.id, l.title]));

  if (intent === "loans") {
    const lines = loans.loans.map((l) => `- ${l.title}, due ${formatDueDate(l.dueDate)}`);
    return say(lines.length ? `You have ${lines.length} ${lines.length === 1 ? "book" : "books"} out:\n${lines.join("\n")}` : "You have no books out.");
  }

  if (!fees) return calls(call("get_fees"));
  const renewals = resultsOf<RenewResult>("renew_loan");
  if (renewals.length === 0 && loans.loans.length > 0)
    return calls(...loans.loans.map((l) => call("renew_loan", { loanId: l.id })));

  const lines = renewals.map((r) =>
    r.ok
      ? `- Renewed ${r.loan.title}, now due ${formatDueDate(r.loan.dueDate)}`
      : `- Not renewed: ${titles.get(r.loanId)}. ${r.message}`,
  );
  return say(lines.length ? `Here is what happened:\n${lines.join("\n")}` : "There is nothing to renew.");
}

export const scriptedLlm: LlmClient = {
  complete: async ({ messages }) => nextStep(messages),
};
