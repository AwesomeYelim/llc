import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { auth } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { notifyIndexNow } from "@/lib/indexnow"

const CHANNEL_ID = "UC-ycCN7v6gzWxuOvM6BWJAg"
const RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`

interface VideoEntry {
  videoId: string
  title: string
  published: string
}

function parseXML(xml: string): VideoEntry[] {
  const entries: VideoEntry[] = []
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g
  let match

  while ((match = entryRegex.exec(xml)) !== null) {
    const entry = match[1]
    const videoId = entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1] ?? ""
    const title = entry.match(/<title>(.*?)<\/title>/)?.[1] ?? ""
    const published = entry.match(/<published>(.*?)<\/published>/)?.[1] ?? ""

    if (videoId && title) {
      entries.push({ videoId, title, published })
    }
  }

  return entries
}

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

// 채널의 업로드 재생목록 ID는 채널 ID의 UC… → UU… 로 치환
const UPLOADS_PLAYLIST = "UU" + CHANNEL_ID.slice(2)

// 1순위: YouTube Data API v3 (API 키 필요, IP 차단 없음)
async function fetchViaDataApi(): Promise<VideoEntry[]> {
  const key = process.env.YOUTUBE_API_KEY
  if (!key) return []

  const url =
    `https://www.googleapis.com/youtube/v3/playlistItems` +
    `?part=snippet&maxResults=20&playlistId=${UPLOADS_PLAYLIST}&key=${key}`
  const res = await fetch(url, { cache: "no-store" })
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`YouTube Data API failed: ${res.status} ${body.slice(0, 200)}`)
  }

  const data = (await res.json()) as {
    items?: Array<{
      snippet?: {
        title?: string
        publishedAt?: string
        resourceId?: { videoId?: string }
      }
    }>
  }

  return (data.items ?? [])
    .map((it) => ({
      videoId: it.snippet?.resourceId?.videoId ?? "",
      title: it.snippet?.title ?? "",
      published: it.snippet?.publishedAt ?? "",
    }))
    .filter((v) => v.videoId && v.title)
}

// 2순위(폴백): RSS — Vercel IP에 간헐적 503이라 짧은 지연 후 재시도
async function fetchViaRss(attempts = 4): Promise<VideoEntry[]> {
  let lastStatus = 0
  for (let i = 0; i < attempts; i++) {
    const res = await fetch(RSS_URL, {
      next: { revalidate: 0 },
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "ko-KR,ko;q=0.9" },
    })
    if (res.ok) return parseXML(await res.text())
    lastStatus = res.status
    if (res.status !== 503 && res.status !== 429) break
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1200 * (i + 1)))
  }
  throw new Error(`YouTube RSS fetch failed: ${lastStatus}`)
}

async function fetchVideos(): Promise<VideoEntry[]> {
  // Data API 키가 있으면 우선 사용, 실패 시 RSS로 폴백
  try {
    const viaApi = await fetchViaDataApi()
    if (viaApi.length > 0) return viaApi
  } catch (e) {
    console.error("Data API 실패, RSS로 폴백:", e)
  }
  return fetchViaRss()
}

async function syncYoutube() {
  const videos = await fetchVideos()

  let synced = 0
  let skipped = 0
  const newPaths: string[] = []

  for (const video of videos) {
    const title = video.title.trim()

    const existing = await prisma.sermon.findFirst({
      where: { youtubeId: video.videoId },
    })

    if (existing) {
      skipped++
      continue
    }

    // 라이브 예배만 허용. 두 가지 패턴:
    //   1) "N월"로 시작 — 일반 주일 예배
    //   2) 절기 키워드로 시작 — 성탄, 크리스마스, 부활절, 추수감사 등
    // 찬양 모음("주님 날 위해 / 오후 찬양 예배")이나 편집본(" | " 포함)은 제외
    const SEASON_PREFIXES = /^(성탄|크리스마스|부활|추수감사|사순|대림|종려|송구영신|맥추|성령강림)/
    const startsWithDate = /^\d+월/.test(title) || SEASON_PREFIXES.test(title)
    const isEditedRepost = title.includes(" | ")

    if (!startsWithDate || isEditedRepost) {
      skipped++
      continue
    }

    const scriptureMatch = title.match(/([가-힣]+\s*\d+[:\s]*\d+[-~]?\d*)/)
    const isAfternoon =
      title.includes("오후찬양예배") ||
      title.includes("오후 예배") ||
      title.includes("오후예배") ||
      title.includes("찬양 예배")
    const serviceType = isAfternoon ? "SUNDAY_AFTERNOON" : "SUNDAY_MAIN"

    const sermon = await prisma.sermon.create({
      data: {
        title,
        scripture: scriptureMatch?.[1] ?? "",
        sermonDate: new Date(video.published),
        serviceType,
        youtubeUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
        youtubeId: video.videoId,
      },
    })
    newPaths.push(`/sermons/${sermon.id}`)
    synced++
  }

  // 삭제된 영상 정리: oEmbed를 병렬로 확인 (직렬 루프는 Vercel 타임아웃 위험)
  const allSermons = await prisma.sermon.findMany({
    select: { id: true, youtubeId: true },
    where: { youtubeId: { not: null } },
  })

  let deleted = 0
  const checkResults = await Promise.allSettled(
    allSermons
      .filter((s) => s.youtubeId)
      .map(async (sermon) => {
        const check = await fetch(
          `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${sermon.youtubeId}&format=json`,
          { cache: "no-store", signal: AbortSignal.timeout(3000) }
        )
        return { id: sermon.id, missing: check.status === 404 }
      })
  )

  const toDelete = checkResults
    .filter(
      (r): r is PromiseFulfilledResult<{ id: number; missing: boolean }> =>
        r.status === "fulfilled" && r.value.missing
    )
    .map((r) => r.value.id)

  if (toDelete.length > 0) {
    await prisma.sermon.deleteMany({ where: { id: { in: toDelete } } })
    deleted = toDelete.length
  }

  if (newPaths.length > 0 || deleted > 0) {
    if (newPaths.length > 0) notifyIndexNow(newPaths)
    revalidatePath("/sermons")
    revalidatePath("/")
  }

  return { success: true, synced, skipped, deleted, total: videos.length }
}

// Vercel Cron (매일 자동)
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await syncYoutube()
    return NextResponse.json(result)
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    console.error("YouTube cron sync error:", error)
    return NextResponse.json({ error: "Sync failed", detail: msg }, { status: 500 })
  }
}

// 관리자 수동 동기화
export async function POST() {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await syncYoutube()
    return NextResponse.json(result)
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    console.error("YouTube sync error:", error)
    return NextResponse.json(
      { error: "동기화 중 오류가 발생했습니다.", detail: msg },
      { status: 500 }
    )
  }
}
