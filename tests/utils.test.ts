import assert from "node:assert/strict";
import { test } from "node:test";
import { LATE_FEE_CAP_CENTS, LATE_FEE_CENTS_PER_DAY } from "@schema/constants";
import { addDays, daysBetween, formatDueDate } from "@utils/dates";
import { formatCents, lateFee, totalFees } from "@utils/fees";

const loan = { id: "l", memberId: "m", bookId: "b", title: "T", author: "A", renewalCount: 0 };

test("addDays crosses month, year and leap day", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("daysBetween is signed", () => {
  assert.equal(daysBetween("2026-05-01", "2026-05-08"), 7);
  assert.equal(daysBetween("2026-05-08", "2026-05-01"), -7);
  assert.equal(daysBetween("2026-05-01", "2026-05-01"), 0);
});

test("formatDueDate does not shift with the local time zone", () => {
  assert.equal(formatDueDate("2026-05-01"), "1 May");
});

test("no late fee before or on the due date", () => {
  assert.equal(lateFee("2026-05-10", "2026-05-01"), 0);
  assert.equal(lateFee("2026-05-10", "2026-05-10"), 0);
});

test("late fee accrues per day and stops at the cap", () => {
  assert.equal(lateFee("2026-05-10", "2026-05-11"), LATE_FEE_CENTS_PER_DAY);
  assert.equal(lateFee("2026-05-10", "2026-05-14"), 4 * LATE_FEE_CENTS_PER_DAY);
  assert.equal(lateFee("2026-05-10", "2027-05-10"), LATE_FEE_CAP_CENTS);
});

test("totalFees adds recorded fees to accruing ones", () => {
  const loans = [{ ...loan, dueDate: "2026-05-08" }, { ...loan, dueDate: "2026-06-01" }];
  const fees = totalFees(loans, [{ description: "Damaged cover", cents: 200 }], "2026-05-10");
  assert.equal(fees.totalCents, 200 + 2 * LATE_FEE_CENTS_PER_DAY);
  assert.equal(fees.items.length, 2);
  assert.deepEqual(totalFees([], [], "2026-05-10"), { totalCents: 0, items: [] });
});

test("formatCents", () => {
  assert.equal(formatCents(0), "$0.00");
  assert.equal(formatCents(150), "$1.50");
});
