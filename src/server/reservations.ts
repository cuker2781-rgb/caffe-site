import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  MAX_GUESTS, TABLES, getAvailability, getAvailableSlots, getBistroClock,
  getHallSnapshot, isServiceTime, isTableId, isVisitDate, type Reservation,
} from "@/data/hall";
import { quotePreorder, type PreorderQuote } from "@/data/menu";
import type {
  BookingConfirmation, BookingError, BookingRequest, HallSnapshot, VisitDate,
} from "@/types/bistro";

type Failure = { ok: false; error: BookingError | "invalidRequest" | "requestIdConflict" };
type Outcome = Failure | { ok: true; booking: BookingConfirmation; created: boolean };
type Checked = { ok: true; request: BookingRequest; quote: PreorderQuote };

const fail = (error: Failure["error"]): Failure => ({ ok: false, error });
const requestKey = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
let connection: DatabaseSync | undefined;

// Keep this directory on a persistent local volume, outside the public asset tree.
function database(): DatabaseSync {
  if (connection) return connection;
  const directory = process.env.TLEVO_DATA_DIR || join(process.cwd(), ".tlevo");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, "bookings.sqlite"));
  try {
    db.exec(`
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS bookings (
        request_id TEXT PRIMARY KEY,
        fingerprint TEXT NOT NULL,
        code TEXT NOT NULL UNIQUE,
        visit_date TEXT NOT NULL,
        visit_time TEXT NOT NULL,
        table_id TEXT NOT NULL,
        confirmation TEXT NOT NULL CHECK (json_valid(confirmation)),
        created_at TEXT NOT NULL,
        UNIQUE (visit_date, table_id, visit_time)
      ) STRICT;
    `);
    connection = db;
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

// A public lookup can only read the three fields used to compute occupancy.
function occupancy(db: DatabaseSync, first: VisitDate, second = first): Reservation[] {
  const rows = db.prepare(`
    SELECT visit_date, visit_time, table_id FROM bookings
    WHERE visit_date IN (?, ?) ORDER BY visit_date, visit_time, table_id
  `).all(first, second);
  return rows.map(({ visit_date: date, visit_time: time, table_id: tableId }) => {
    if (!isVisitDate(date) || !isServiceTime(time) || !isTableId(tableId)) {
      throw new Error("Invalid reservation record");
    }
    return { date, time, tableId };
  });
}

export function readAvailability(date?: VisitDate): {
  hall: HallSnapshot;
  day?: { status: "ready"; date: VisitDate; reservations: Reservation[] };
} {
  const db = database();
  const now = new Date();
  const today = getBistroClock(now).date;
  const records = occupancy(db, today, date);
  const hall = getHallSnapshot(records, now);
  if (!date) return { hall };
  return { hall, day: { status: "ready", date, reservations: records.filter((row) => row.date === date) } };
}

function validate(input: unknown): Checked | Failure {
  if (input === null || typeof input !== "object" || Array.isArray(input)) return fail("invalidRequest");
  const fields = input as Record<string, unknown>;
  const { requestId, date, time, guests, tableId } = fields;
  if (typeof requestId !== "string" || !requestKey.test(requestId)) return fail("invalidRequest");
  if (!isVisitDate(date)) return fail("invalidDate");
  if (!isServiceTime(time)) return fail("invalidTime");
  if (typeof guests !== "number" || !Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) {
    return fail("invalidGuests");
  }
  if (!isTableId(tableId)) return fail("missingTable");
  if (guests > TABLES[tableId].capacity) return fail("insufficientSeats");

  if (typeof fields.guestName !== "string") return fail("invalidName");
  const guestName = fields.guestName.trim().normalize("NFC");
  if (guestName.length > 80 || !/\p{L}/u.test(guestName) || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(guestName)) {
    return fail("invalidName");
  }
  if (fields.wishes !== undefined && typeof fields.wishes !== "string") return fail("longWishes");
  const wishes = fields.wishes?.trim().replace(/\r\n?/g, "\n").normalize("NFC") ?? "";
  if (wishes.length > 500 || /[\p{Cc}\p{Cs}]/u.test(wishes.replace(/[\n\t]/g, ""))) return fail("longWishes");

  const quote = quotePreorder(fields.preorder);
  if (!quote || quote.preorder.some((line) => line.quantity > 99)) return fail("invalidPreorder");
  const preorder = quote.preorder.map(({ dishId, quantity }) => ({ dishId, quantity }))
    .sort((a, b) => a.dishId.localeCompare(b.dishId, "en"));
  return {
    ok: true, quote,
    request: {
      requestId: requestId.toLowerCase(), date, time, guests, tableId, guestName,
      ...(wishes && { wishes }), preorder,
    },
  };
}

function save(db: DatabaseSync, { request, quote }: Checked): Outcome {
  const { requestId, date, time, guests, tableId, guestName, wishes } = request;
  // Compare the original intent without prices, which can change between retries.
  const fingerprint = createHash("sha256").update(JSON.stringify(request)).digest("hex");
  const prior = db.prepare("SELECT fingerprint, confirmation FROM bookings WHERE request_id = ?").get(requestId);
  if (prior) {
    if (prior.fingerprint !== fingerprint) return fail("requestIdConflict");
    if (typeof prior.confirmation !== "string") throw new Error("Invalid confirmation");
    return { ok: true, created: false, booking: JSON.parse(prior.confirmation) as BookingConfirmation };
  }

  const now = new Date();
  if (date < getBistroClock(now).date) return fail("invalidDate");
  const slots = getAvailableSlots(date, [], { now, preparationMinutes: quote.preparationMinutes });
  if (!slots.some((slot) => slot.time === time)) {
    const canVisit = getAvailableSlots(date, [], { now }).some((slot) => slot.time === time);
    return fail(canVisit ? "tooLate" : "invalidTime");
  }
  const availability = getAvailability({ date, time }, occupancy(db, date));
  if (availability.reservedTableIds.includes(tableId)) return fail("tableTaken");

  const booking: BookingConfirmation = {
    code: `#${randomBytes(6).toString("hex").toUpperCase()}`,
    date, time, guests, tableId, guestName, ...(wishes && { wishes }),
    preorder: quote.preorder, totalKopiyky: quote.totalKopiyky,
  };
  db.prepare(`
    INSERT INTO bookings
      (request_id, fingerprint, code, visit_date, visit_time, table_id, confirmation, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(requestId, fingerprint, booking.code, date, time, tableId, JSON.stringify(booking), now.toISOString());
  return { ok: true, created: true, booking };
}

export function reserveTable(input: unknown): Outcome {
  const checked = validate(input);
  if (!checked.ok) return checked;
  const db = database();
  // Take the write lock before checking overlaps, including across Node processes.
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = save(db, checked);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
