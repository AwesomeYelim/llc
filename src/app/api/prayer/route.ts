import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { consumeRateLimit, PRAYER_RULE } from "@/lib/rate-limit"

const MAX_CONTENT = 2000
const MAX_NAME = 50

export async function GET(req: NextRequest) {
  const adminOnly = req.nextUrl.searchParams.get("admin") === "1"
  const session = await auth()

  if (adminOnly && !session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const prayers = await prisma.prayerRequest.findMany({
    // 공개 조회는 안내 문구대로 익명이 아니면서 응답된 기도만 보여준다.
    where: adminOnly ? {} : { isAnonymous: false, isAnswered: true },
    orderBy: { createdAt: "desc" },
    take: adminOnly ? 100 : 20,
  })

  return NextResponse.json(prayers)
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const content = typeof body?.content === "string" ? body.content.trim() : ""
  const name = typeof body?.name === "string" ? body.name.trim() : ""
  const isAnonymous = body?.isAnonymous === true

  if (!content) {
    return NextResponse.json({ error: "내용을 입력해주세요." }, { status: 400 })
  }
  if (content.length > MAX_CONTENT) {
    return NextResponse.json({ error: `내용은 ${MAX_CONTENT}자까지 입력할 수 있습니다.` }, { status: 400 })
  }
  if (name.length > MAX_NAME) {
    return NextResponse.json({ error: `이름은 ${MAX_NAME}자까지 입력할 수 있습니다.` }, { status: 400 })
  }
  if (!(await consumeRateLimit(PRAYER_RULE, req.headers))) {
    return NextResponse.json({ error: "잠시 후 다시 시도해주세요." }, { status: 429 })
  }

  const prayer = await prisma.prayerRequest.create({
    data: {
      name: isAnonymous ? "익명" : name || "익명",
      content,
      isAnonymous,
    },
  })

  return NextResponse.json(prayer, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const id = req.nextUrl.searchParams.get("id")
  if (!id || isNaN(Number(id))) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 })
  }

  await prisma.prayerRequest.delete({ where: { id: Number(id) } })
  return NextResponse.json({ success: true })
}
