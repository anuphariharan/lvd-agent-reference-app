// L9: draws the agent's events. The agent never touches the screen.
import { useState, type FormEvent } from "react";
import type { AgentEvent } from "@schema/agent-events";
import { askAgent } from "../../services/agent-client";

const SUGGESTIONS = ["Which books do I have out?", "Do I owe any late fees?", "Renew everything I can."];

interface Line {
  from: "you" | "desk" | "step";
  text: string;
}

function lineFor(event: AgentEvent): Line | undefined {
  if (event.type === "message") return { from: "desk", text: event.text };
  if (event.type === "tool.started") return { from: "step", text: `Using ${event.toolName}` };
  if (event.type === "run.failed") return { from: "desk", text: event.reason };
  return undefined;
}

export function ChatPanel({ token, onRunEnd }: { token: string; onRunEnd: () => void }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const add = (line: Line) => setLines((all) => [...all, line]);

  async function send(message: string) {
    setBusy(true);
    setDraft("");
    add({ from: "you", text: message });
    try {
      for await (const event of askAgent(token, message)) {
        const line = lineFor(event);
        if (line) add(line);
      }
    } catch (error) {
      add({ from: "desk", text: (error as Error).message });
    }
    setBusy(false);
    onRunEnd();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim() && !busy) void send(draft.trim());
  }

  return (
    <section aria-labelledby="chat-heading">
      <h2 id="chat-heading">Ask the desk</h2>
      <ol className="chat" aria-live="polite">
        {lines.map((line, i) => (
          <li key={i} className={line.from}>{line.text}</li>
        ))}
      </ol>
      <p>
        {SUGGESTIONS.map((s) => (
          <button key={s} disabled={busy} onClick={() => void send(s)}>{s}</button>
        ))}
      </p>
      <form onSubmit={submit}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Message" maxLength={500} />
        <button disabled={busy || !draft.trim()}>Send</button>
      </form>
    </section>
  );
}
