<p align="center">
  <img src="docs/banner.svg" alt="Layered Volatility Decomposition: nine layers from Schema at the bottom to UI at the top" width="100%">
</p>

<h1 align="center">LVD reference app: an AI agent in nine enforced layers</h1>

<p align="center">
  <a href="https://github.com/anuphariharan/lvd-agent-reference-app/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/anuphariharan/lvd-agent-reference-app/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://doi.org/10.5281/zenodo.25613850"><img alt="DOI" src="https://zenodo.org/badge/DOI/10.5281/zenodo.25613850.svg"></a>
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green">
  <img alt="Node 26+" src="https://img.shields.io/badge/node-%3E%3D26-339933?logo=nodedotjs&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Model Context Protocol" src="https://img.shields.io/badge/MCP-official%20SDK-8A2BE2">
  <img alt="No API key needed" src="https://img.shields.io/badge/API%20key-not%20needed-brightgreen">
</p>

Layered Volatility Decomposition (LVD) sorts code into nine layers by how often it is expected to change, with the slowest-changing at the bottom. A component may import from its own layer or below, never from above, and two further rules keep tools independent of each other (A5) and limit what the UI can reach (A6).

This app is a small, runnable example: a member asks an agent about their library loans, and it answers by chaining tools. Books and members are made up.

<table>
  <tr>
    <td width="150">
      <a href="https://neuralnair.com/lvd/book.html"><img src="https://neuralnair.com/assets/cover.jpg" width="130" alt="Cover of Layered Volatility Decomposition, 2nd Edition, by Anup Hariharan Nair"></a>
    </td>
    <td>
      <strong>Based on the book</strong><br>
      This project puts into code the nine-layer architecture from <a href="https://neuralnair.com/lvd/book.html"><em>Layered Volatility Decomposition</em>, 2nd Edition</a>, by Anup Hariharan Nair.<br><br>
      <a href="https://neuralnair.com/lvd/book.html">About the book</a> · <a href="https://www.amazon.com/dp/B0HSNBHH5Y">Get it on Amazon</a>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/demo.gif" alt="The agent lists loans, checks fees, then tries to renew each loan; two renew and two are refused with a reason" width="90%">
</p>

## Why look at this

- **A whole agent stack you can read in one sitting:** React UI, agent loop, skills, MCP server, REST API, tools and storage.
- **The architecture is checked, not just drawn:** one command fails on an import that breaks a rule, and CI runs it.
- **Business rules in one place:** the button and the agent call the same renewal function.
- **Runs offline after install:** a scripted model stands in until you add a key.

**Jump to:** [Quick start](#quick-start) · [The nine layers](#the-nine-layers) · [One request](#one-request-from-ui-to-schema) · [Try breaking it](#try-breaking-it) · [Change it](#change-it)

## Quick start

You need [Node.js](https://nodejs.org) 26 or later. Clone this repository, then in its folder:

```bash
npm install
npm start
```

Open http://localhost:3000 (if that port is taken, set `PORT` in a `.env` file) and try:

- Which books do I have out?
- Do I owe any late fees?
- Renew everything I can.

No API key is needed: a scripted stand-in plays the model. The data lives in memory, so restarting resets it. Switch the signed-in member to Sam Okafor to see what happens when fees are owed.

To use Claude instead, copy `.env.example` to `.env`, set `ANTHROPIC_API_KEY`, and restart. This makes paid API calls. The default model, `claude-opus-5-6`, needs 30-day data retention on your account; set `ANTHROPIC_MODEL` to use another.

```bash
npm test               # unit tests and one end-to-end test
npm run typecheck
npm run check:layers   # fails on any import that breaks the rules
```

## The nine layers

Each folder under `src/` is one layer. Arrows mean "may import": a layer may also import any layer further down, except where A5 and A6 say otherwise.

```mermaid
flowchart TD
  L9["L9 UI: React chat and loans list"] --> L8
  L8["L8 Agents: agent loop, emits events"] --> L7
  L7["L7 Skills: Markdown, no code"] --> L6
  L6["L6 MCP + Auth: MCP server and tool definitions"] --> L5
  L5["L5 API + Auth: REST routes, demo sign-in"] --> L4
  L4["L4 Tools: listLoans, getFees, renewLoan"] --> L3
  L3["L3 Resources: repository and LLM adapters"] --> L2
  L2["L2 Utils: fee and date functions"] --> L1
  L1["L1 Schema: types, validation, constants"]
  classDef fast fill:#f5d0fe,stroke:#a21caf,color:#000
  classDef middle fill:#bfdbfe,stroke:#1d4ed8,color:#000
  classDef stable fill:#bbf7d0,stroke:#15803d,color:#000
  class L9,L8,L7 fast
  class L6,L5,L4 middle
  class L3,L2,L1 stable
```

| Rule | Meaning here |
|---|---|
| No upward imports | Lower layers know nothing about higher ones |
| No loops | Files in one layer may import each other only without a cycle |
| A5 | A file in `l4-tools` never imports another |
| A6 | The UI imports only L1, L2 and the `contract/` folders of L5 to L8 |
| Agents use MCP | `l8-agents` never imports a tool |
| Skills are documents | `l7-skills` holds Markdown only; the agent reads it as text |

The layers have path aliases: `@schema`, `@utils`, `@resources`, `@tools`, `@api`, `@mcp`, `@agents`, `@ui`.

[`src/main.ts`](src/main.ts) is the one file outside the layers. It connects the pieces at startup, holds no logic, and nothing may import it. It is how the chat route in L5 can run an agent from L8 without importing it: L5 declares the function it needs, and `main.ts` passes it in. This is a choice made for this app.

## One request, from UI to Schema

You press **Renew everything I can.**

1. **L9** [`ChatPanel.tsx`](src/l9-ui/features/chat/ChatPanel.tsx) hands the message to [`agent-client.ts`](src/l9-ui/services/agent-client.ts), which posts it to the path named in L5's [published contract](src/l5-api/contract/api-contract.ts).
2. **L5** [`routes.ts`](src/l5-api/routes.ts) checks the demo token, validates the body and calls the agent it was given.
3. **L8** [`agent-loop.ts`](src/l8-agents/agent-loop.ts) connects to the MCP server, loads the skills, and asks the model what to do next until there is nothing left to do.
4. **L7** [`renew-everything.md`](src/l7-skills/renew-everything.md) tells the model the steps: list loans, check fees, try to renew each one.
5. **L6** [`tool-definitions.ts`](src/l6-mcp/tool-definitions.ts) receives each call. The member was fixed when the agent authenticated, so the model cannot name someone else.
6. **L4** [`renew-loan.ts`](src/l4-tools/renew-loan.ts) applies the rules: it refuses if fees are owed, another member has a hold, or the renewal limit is reached.
7. **L3** [`library.ts`](src/l3-resources/library.ts) reads and writes SQLite, and [`llm/`](src/l3-resources/llm) holds the model adapters.
8. **L2** [`fees.ts`](src/l2-utils/fees.ts) and [`dates.ts`](src/l2-utils/dates.ts) do the arithmetic. `getFees` and `renewLoan` both need the fee total, and a tool may not import a tool, so it lives down here.
9. **L1** [`loans.ts`](src/l1-schema/loans.ts) defines the loan, and [`agent-events.ts`](src/l1-schema/agent-events.ts) the events that travel back up for the UI to draw.

The **Renew** button beside a book skips the agent: L9, L5, then the same L4 function. The rules cannot differ between the two, because there is one copy.

## Try breaking it

Add this line to the top of `src/l9-ui/features/loans/LoansList.tsx`:

```ts
import { renewLoan } from "@tools/renew-loan";
```

Run `npm run check:layers`:

```
src/l9-ui/features/loans/LoansList.tsx
  [A6] imports "@tools/renew-loan": the UI may not import L4 tools. Allowed: L1, L2 and published contracts of L5 to L8

Layer check failed: 1 violation(s).
```

Undo it, then try `import { getFees } from "./get-fees";` in `src/l4-tools/renew-loan.ts` to see A5.

The checker is [`scripts/check-layers.ts`](scripts/check-layers.ts), and its tests feed it one bad import or file for each rule. Besides the rules above it enforces five choices of this repo: vendor SDKs stay in L3, L1 imports no package but Zod, L2 imports no Node modules, a `contract/` folder imports only L1, L2 and other contracts, and UI features do not import each other. It reads imports only, so it cannot tell whether a rule has been copied into the wrong layer. That still takes review.

## Change it

Three changes, each made on a scratch branch, with type checks, tests and the layer check passing afterwards. Counts are from `git diff --stat`.

| Change | Files touched | Which | Branch |
|---|---:|---|---|
| New late-fee rate (25c to 40c a day) | **4**: 1 source, 3 tests | `l1-schema/constants.ts`; `tools`, `api` and end-to-end tests that state the old amounts | [`scratch/late-fee-rate`](https://github.com/anuphariharan/lvd-agent-reference-app/compare/main...scratch/late-fee-rate) |
| Different LLM provider (Anthropic to OpenAI) | **7** | New `l3-resources/llm/openai-llm.ts`; `main.ts`, `check-layers.ts` (its vendor SDK list), `package.json`, `package-lock.json`, `.env.example`, this README | [`scratch/llm-provider`](https://github.com/anuphariharan/lvd-agent-reference-app/compare/main...scratch/llm-provider) |
| Redesigned loans screen (list to cards) | **2** | `LoansList.tsx`, `styles.css` | [`scratch/loans-redesign`](https://github.com/anuphariharan/lvd-agent-reference-app/compare/main...scratch/loans-redesign) |

What the counts show:

- The rate is defined once, but four tests expect specific amounts and fail until they are updated.
- The new provider is one new file in L3 and no change to the agent, tools or UI. The other six files are wiring, dependencies and documentation. The old Anthropic adapter and its test were left in place. The new adapter type-checks but has not been run against OpenAI.
- The redesign stays entirely in L9.

## Join in

Questions about where a piece of code belongs make good [issues](https://github.com/anuphariharan/lvd-agent-reference-app/issues). If this helped you, a star helps other people find it.

## Learn more

LVD is described at [neuralnair.com](https://neuralnair.com) and in [the book](https://neuralnair.com/lvd/book.html).
