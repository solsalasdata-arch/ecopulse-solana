import "server-only";
import { NextResponse } from "next/server";

export function jsonError(status: number, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function apiResponse(route: string, run: () => Promise<Response>) {
  let response: Response;
  try {
    response = await run();
  } catch (error) {
    response = error instanceof ApiError
      ? jsonError(error.status, error.message)
      : jsonError(503, "Servicio no disponible. Reintentá más tarde.");
  }
  if (response.status >= 500) console.error(JSON.stringify({ event: "api_error", route, status: response.status }));
  return response;
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
}

export async function readJson(req: Request, maxBytes = 8 * 1024): Promise<Record<string, unknown>> {
  const tooLarge = () => new ApiError(413, "Solicitud demasiado grande");
  if (Number(req.headers.get("content-length")) > maxBytes) throw tooLarge();
  const reader = req.body?.getReader();
  if (!reader) throw new ApiError(400, "JSON inválido");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => undefined);
        throw tooLarge();
      }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "JSON inválido");
  } finally {
    reader.releaseLock();
  }
}
