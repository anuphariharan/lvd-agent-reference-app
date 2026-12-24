// L3: the only file that knows the store is SQLite. Seeded in memory on every start.
import { DatabaseSync } from "node:sqlite";
import { DEMO_MEMBERS } from "@schema/constants";
import { addDays } from "@utils/dates";

const TABLES = `
  CREATE TABLE members (id TEXT PRIMARY KEY, name TEXT NOT NULL, token TEXT NOT NULL UNIQUE);
  CREATE TABLE books (id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL);
  CREATE TABLE loans (id TEXT PRIMARY KEY, member_id TEXT NOT NULL, book_id TEXT NOT NULL,
                      due_date TEXT NOT NULL, renewal_count INTEGER NOT NULL);
  CREATE TABLE holds (book_id TEXT NOT NULL, member_id TEXT NOT NULL);
  CREATE TABLE fees (member_id TEXT NOT NULL, description TEXT NOT NULL, cents INTEGER NOT NULL);
`;

const BOOKS = [
  ["b1", "The Tidewater Almanac", "Imogen Harrow"],
  ["b2", "Lanterns for the Orchard", "Tobias Fenwick"],
  ["b3", "A Cartographer's Winter", "Nadia Roswell"],
  ["b4", "The Clockmaker's Allotment", "Piers Ambledown"],
  ["b5", "Salt and Sparrows", "Wren Castellane"],
];

// id, member, book, due (days from today), renewals so far
const LOANS = [
  ["loan-1", "m1", "b1", 5, 0],
  ["loan-2", "m1", "b2", 9, 0],
  ["loan-3", "m1", "b3", 3, 2],
  ["loan-4", "m1", "b4", 12, 1],
  ["loan-5", "m2", "b5", -6, 0],
] as const;

export function openSeededDatabase(today: string): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(TABLES);
  const insert = (table: string, ...values: (string | number)[]) =>
    db.prepare(`INSERT INTO ${table} VALUES (${values.map(() => "?").join(", ")})`).run(...values);

  for (const m of DEMO_MEMBERS) insert("members", m.id, m.name, m.token);
  for (const book of BOOKS) insert("books", ...book);
  for (const [id, member, book, dueIn, renewals] of LOANS)
    insert("loans", id, member, book, addDays(today, dueIn), renewals);
  insert("holds", "b2", "m2");
  insert("fees", "m2", "Replacement library card", 200);
  return db;
}
