import { createHmac } from "crypto"
import prisma from "@/lib/prisma"

export interface RateLimitRule {
  /** 기능 구분용 이름 */
  name: string
  /** 기간 안에 허용하는 횟수 */
  limit: number
  windowSeconds: number
}

// 교회 와이파이처럼 여러 사람이 한 IP를 함께 쓰는 경우를 고려해 넉넉히 잡는다.
export const LOGIN_RULE: RateLimitRule = { name: "login", limit: 10, windowSeconds: 15 * 60 }
export const PRAYER_RULE: RateLimitRule = { name: "prayer", limit: 10, windowSeconds: 10 * 60 }
export const PAGE_VIEW_RULE: RateLimitRule = { name: "page-view", limit: 300, windowSeconds: 60 }

export function getClientIp(headers: Headers): string {
  // Vercel이 직접 채우는 값이라 방문자가 위조할 수 없다.
  return (
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  )
}

/** IP 원문은 저장하지 않고 해시만 남긴다. */
function toKey(rule: RateLimitRule, ip: string): string {
  const hash = createHmac("sha256", process.env.NEXTAUTH_SECRET || "dev").update(ip).digest("hex")
  return `${rule.name}:${hash.slice(0, 32)}`
}

/**
 * 호출 횟수를 1 올리고 허용 여부를 돌려준다.
 * 제한 기능의 오류로 정상 이용이 막히지 않도록, DB 오류 시에는 허용한다.
 */
export async function consumeRateLimit(rule: RateLimitRule, headers: Headers): Promise<boolean> {
  try {
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO rate_limits (key, count, reset_at)
      VALUES (${toKey(rule, getClientIp(headers))}, 1, now() + make_interval(secs => ${rule.windowSeconds}::int))
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
        reset_at = CASE WHEN rate_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END
      RETURNING count`

    // 가끔 만료된 기록을 정리한다.
    if (Math.random() < 0.01) {
      await prisma.$executeRaw`DELETE FROM rate_limits WHERE reset_at < now()`
    }
    return rows[0].count <= rule.limit
  } catch (error) {
    console.error("Rate limit error:", error)
    return true
  }
}

export async function resetRateLimit(rule: RateLimitRule, headers: Headers): Promise<void> {
  try {
    await prisma.rateLimit.deleteMany({ where: { key: toKey(rule, getClientIp(headers)) } })
  } catch (error) {
    console.error("Rate limit reset error:", error)
  }
}
