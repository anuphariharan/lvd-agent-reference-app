// L9: composes the two features, which never import each other.
import { useState } from "react";
import { DEMO_MEMBERS } from "@schema/constants";
import { ChatPanel } from "./features/chat/ChatPanel";
import { LoansList } from "./features/loans/LoansList";

export function App() {
  const [token, setToken] = useState<string>(DEMO_MEMBERS[0].token);
  const [changes, setChanges] = useState(0);

  return (
    <>
      <header>
        <h1>Lending desk</h1>
        <label>
          Signed in as{" "}
          <select value={token} onChange={(e) => setToken(e.target.value)}>
            {DEMO_MEMBERS.map((m) => (
              <option key={m.id} value={m.token}>{m.name}</option>
            ))}
          </select>
        </label>
      </header>
      <main>
        <LoansList key={`loans-${token}`} token={token} changes={changes} />
        <ChatPanel key={`chat-${token}`} token={token} onRunEnd={() => setChanges((n) => n + 1)} />
      </main>
    </>
  );
}
