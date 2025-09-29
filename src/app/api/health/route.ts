// src/app/api/health/route.ts
import { NextResponse } from "next/server";
import logger from "../../../../lib/logger";

export const runtime = "nodejs"; // ensure Node runtime where pino works

export async function GET() {
  const t0 = Date.now();
  const res = { status: "ok", ts: new Date().toISOString() };

  logger.info({ msg: "health_check", path: "/api/health", method: "GET", res });
  const body = JSON.stringify(res);

  // Basic latency metric logged once
  logger.info({ msg: "health_check_done", took_ms: Date.now() - t0 });

  return new NextResponse(body, {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}