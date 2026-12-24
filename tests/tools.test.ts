import assert from "node:assert/strict";
import { test } from "node:test";
import { openLibrary, type Library } from "@resources/library";
import { LOAN_PERIOD_DAYS, MAX_RENEWALS } from "@schema/constants";
import { addDays } from "@utils/dates";
import { getFees } from "@tools/get-fees";
import { listLoans } from "@tools/list-loans";
import { renewLoan } from "@tools/renew-loan";

const TODAY = "2026-03-10";
const library = () => openLibrary(() => TODAY);

/** A one-loan library, to set each rule's edge exactly. */
function fixture(over: { dueDate?: string; renewalCount?: number; held?: boolean; unpaidCents?: number } = {}) {
  const saved: unknown[][] = [];
  const loan = {
    id: "l1", memberId: "m", bookId: "b", title: "T", author: "A",
    dueDate: over.dueDate ?? TODAY, renewalCount: over.renewalCount ?? 0,
  };
  const fake: Library = {
    today: () => TODAY,
    findMemberIdByToken: () => "m",
    listLoans: () => [loan],
    listUnpaidFees: () => (over.unpaidCents ? [{ description: "fee", cents: over.unpaidCents }] : []),
    isHeldByAnother: () => over.held ?? false,
    saveRenewal: (...args) => void saved.push(args),
  };
  return { fake, saved, renew: () => renewLoan(fake, "m", "l1") };
}

test("listLoans returns only the member's loans, soonest first", () => {
  const loans = listLoans(library(), "m1");
  assert.deepEqual(loans.map((l) => l.id), ["loan-3", "loan-1", "loan-2", "loan-4"]);
  assert.deepEqual(listLoans(library(), "nobody"), []);
});

test("getFees: nothing owed, then recorded plus accruing", () => {
  assert.equal(getFees(library(), "m1").totalCents, 0);
  const fees = getFees(library(), "m2");
  assert.equal(fees.totalCents, 350);
  assert.deepEqual(fees.items.map((i) => i.cents), [200, 150]);
});

test("renewing on the due date extends from it and is saved", () => {
  const { renew, saved } = fixture();
  const result = renew();
  assert.ok(result.ok);
  assert.equal(result.loan.dueDate, addDays(TODAY, LOAN_PERIOD_DAYS));
  assert.deepEqual(saved, [["l1", result.loan.dueDate, 1]]);
});

test("the last allowed renewal works, the next is refused", () => {
  assert.ok(fixture({ renewalCount: MAX_RENEWALS - 1 }).renew().ok);
  const result = fixture({ renewalCount: MAX_RENEWALS }).renew();
  assert.ok(!result.ok);
  assert.equal(result.reason, "renewal_limit");
});

for (const [reason, over] of [
  ["fees_owed", { unpaidCents: 1 }],
  ["fees_owed", { dueDate: "2026-03-09" }],
  ["hold", { held: true }],
] as const) {
  test(`refuses (${reason}) and saves nothing: ${JSON.stringify(over)}`, () => {
    const { renew, saved } = fixture(over);
    const result = renew();
    assert.ok(!result.ok);
    assert.equal(result.reason, reason);
    assert.deepEqual(saved, []);
  });
}

test("fees are reported before a hold or a limit", () => {
  const result = fixture({ unpaidCents: 5, held: true, renewalCount: MAX_RENEWALS }).renew();
  assert.ok(!result.ok);
  assert.equal(result.reason, "fees_owed");
});

test("someone else's loan looks like no loan", () => {
  const result = renewLoan(library(), "m1", "loan-5");
  assert.ok(!result.ok);
  assert.equal(result.reason, "not_found");
});

test("on the seeded data, one member gets each outcome", () => {
  const lib = library();
  const outcomes = listLoans(lib, "m1").map((l) => {
    const r = renewLoan(lib, "m1", l.id);
    return [l.id, r.ok ? "renewed" : r.reason];
  });
  assert.deepEqual(Object.fromEntries(outcomes), {
    "loan-1": "renewed", "loan-2": "hold", "loan-3": "renewal_limit", "loan-4": "renewed",
  });
  assert.equal(listLoans(lib, "m1").find((l) => l.id === "loan-1")?.renewalCount, 1);
});
