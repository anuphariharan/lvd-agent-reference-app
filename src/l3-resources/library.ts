// L3: what the tools know about storage and time. No SQLite type crosses this file.
import type { Fees, Loan } from "@schema/loans";
import { openSeededDatabase } from "./database";

export interface Library {
  today(): string;
  findMemberIdByToken(token: string): string | undefined;
  listLoans(memberId: string): Loan[];
  listUnpaidFees(memberId: string): Fees["items"];
  isHeldByAnother(bookId: string, memberId: string): boolean;
  saveRenewal(loanId: string, dueDate: string, renewalCount: number): void;
}

const systemClock = () => new Date().toISOString().slice(0, 10);

export function openLibrary(today: () => string = systemClock): Library {
  const db = openSeededDatabase(today());
  return {
    today,
    findMemberIdByToken: (token) =>
      db.prepare("SELECT id FROM members WHERE token = ?").get(token)?.id as string | undefined,
    listLoans: (memberId) =>
      db
        .prepare(
          `SELECT loans.id, member_id AS memberId, book_id AS bookId, title, author,
                  due_date AS dueDate, renewal_count AS renewalCount
             FROM loans JOIN books ON books.id = book_id
            WHERE member_id = ? ORDER BY due_date`,
        )
        .all(memberId)
        .map((row) => ({ ...row }) as unknown as Loan),
    listUnpaidFees: (memberId) =>
      db
        .prepare("SELECT description, cents FROM fees WHERE member_id = ?")
        .all(memberId)
        .map((row) => ({ ...row }) as Fees["items"][number]),
    isHeldByAnother: (bookId, memberId) =>
      db.prepare("SELECT 1 FROM holds WHERE book_id = ? AND member_id <> ?").get(bookId, memberId) !== undefined,
    saveRenewal: (loanId, dueDate, renewalCount) =>
      void db.prepare("UPDATE loans SET due_date = ?, renewal_count = ? WHERE id = ?").run(dueDate, renewalCount, loanId),
  };
}
