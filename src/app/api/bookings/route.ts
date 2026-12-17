import { getBistroClock, isVisitDate } from "@/data/hall";
import { readAvailability, reserveTable } from "@/server/reservations";
import type { BookingError, BookingResult } from "@/types/bistro";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const maxPayload = 8 * 1024;
const headers = { "Cache-Control": "private, no-store" };

function failure(error: BookingError, status: number) {
  return Response.json({ ok: false, error } satisfies BookingResult, { status, headers });
}

// A request without a date returns only the live hall summary.
export function GET(request: Request) {
  const dates = new URL(request.url).searchParams.getAll("date");
  const date = dates[0];
  if (dates.length > 1 || (date !== undefined && (!isVisitDate(date) || date < getBistroClock().date))) {
    return failure("invalidDate", 400);
  }
  try {
    return Response.json({ ok: true, ...readAvailability(date) }, { headers });
  } catch {
    return failure("server", 503);
  }
}

async function readBody(request: Request): Promise<unknown> {
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxPayload) {
        await reader.cancel();
        throw new RangeError();
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") return failure("server", 415);
  if (Number(request.headers.get("content-length")) > maxPayload) return failure("server", 413);

  let input: unknown;
  try {
    input = await readBody(request);
  } catch (error) {
    return failure("server", error instanceof RangeError ? 413 : 400);
  }

  try {
    const result = reserveTable(input);
    if (!result.ok) {
      if (result.error === "invalidRequest") return failure("server", 400);
      if (result.error === "requestIdConflict") return failure("server", 409);
      return failure(result.error, result.error === "tableTaken" ? 409 : 422);
    }
    const body = { ok: true, booking: result.booking } satisfies BookingResult;
    return Response.json(body, { status: result.created ? 201 : 200, headers });
  } catch {
    return failure("server", 503);
  }
}
