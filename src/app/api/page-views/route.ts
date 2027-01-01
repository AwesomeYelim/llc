import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { consumeRateLimit, PAGE_VIEW_RULE } from "@/lib/rate-limit"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const path = body?.path

  if (typeof path !== "string" || !path.startsWith("/") || path.length > 500) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 })
  }
  if (!(await consumeRateLimit(PAGE_VIEW_RULE, request.headers))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 })
  }

  await prisma.pageView.create({
    data: {
      path,
      referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 500) || null : null,
    },
  })

  return NextResponse.json({ success: true })
}
