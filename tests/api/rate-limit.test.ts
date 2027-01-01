import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'

vi.mock('@/lib/auth', () => ({ auth: vi.fn().mockResolvedValue(null) }))

import { GET as getPrayer, POST as postPrayer } from '@/app/api/prayer/route'
import { POST as postView } from '@/app/api/page-views/route'
import { consumeRateLimit, getClientIp, LOGIN_RULE } from '@/lib/rate-limit'

const post = (path: string, body: unknown) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method: 'POST',
    headers: { 'x-real-ip': '203.0.113.7' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const setCount = (count: number) => vi.mocked(prisma.$queryRaw).mockResolvedValue([{ count }] as never)

beforeEach(() => {
  vi.resetAllMocks()
  setCount(1)
})

describe('consumeRateLimit', () => {
  const headers = new Headers({ 'x-real-ip': '203.0.113.7' })

  it('한도까지는 허용하고 넘으면 막는다', async () => {
    setCount(LOGIN_RULE.limit)
    expect(await consumeRateLimit(LOGIN_RULE, headers)).toBe(true)
    setCount(LOGIN_RULE.limit + 1)
    expect(await consumeRateLimit(LOGIN_RULE, headers)).toBe(false)
  })

  it('IP 원문을 저장하지 않는다', async () => {
    await consumeRateLimit(LOGIN_RULE, headers)
    expect(JSON.stringify(vi.mocked(prisma.$queryRaw).mock.calls[0])).not.toContain('203.0.113.7')
  })

  it('DB 오류 시에는 이용을 막지 않는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error('down'))
    expect(await consumeRateLimit(LOGIN_RULE, headers)).toBe(true)
  })

  it('x-real-ip를 우선하고 없으면 x-forwarded-for의 첫 값을 쓴다', () => {
    expect(getClientIp(new Headers({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1')
    expect(getClientIp(new Headers({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' }))).toBe('2.2.2.2')
  })
})

describe('/api/prayer', () => {
  it('정상 등록', async () => {
    vi.mocked(prisma.prayerRequest.create).mockResolvedValue({ id: 1 } as never)
    const res = await postPrayer(post('/api/prayer', { name: ' 홍길동 ', content: ' 기도 ' }))
    expect(res.status).toBe(201)
    expect(prisma.prayerRequest.create).toHaveBeenCalledWith({
      data: { name: '홍길동', content: '기도', isAnonymous: false },
    })
  })

  it('한도를 넘으면 429이고 저장하지 않는다', async () => {
    setCount(11)
    expect((await postPrayer(post('/api/prayer', { content: '기도' }))).status).toBe(429)
    expect(prisma.prayerRequest.create).not.toHaveBeenCalled()
  })

  it.each([['잘못된 JSON', '{'], ['문자열이 아닌 내용', { content: 1 }], ['너무 긴 내용', { content: 'a'.repeat(2001) }], ['너무 긴 이름', { content: '기도', name: 'a'.repeat(51) }]])(
    '%s은 400',
    async (_label, body) => {
      expect((await postPrayer(post('/api/prayer', body))).status).toBe(400)
      expect(prisma.prayerRequest.create).not.toHaveBeenCalled()
    }
  )

  it('공개 조회는 응답된 실명 기도만 찾는다', async () => {
    vi.mocked(prisma.prayerRequest.findMany).mockResolvedValue([])
    await getPrayer(new NextRequest('http://localhost:3000/api/prayer'))
    expect(vi.mocked(prisma.prayerRequest.findMany).mock.calls[0][0]?.where).toEqual({
      isAnonymous: false,
      isAnswered: true,
    })
  })
})

describe('/api/page-views', () => {
  it('정상 경로는 기록하고 잘못된 경로는 400', async () => {
    expect((await postView(post('/api/page-views', { path: '/bulletin' }))).status).toBe(200)
    expect((await postView(post('/api/page-views', { path: 'http://x' }))).status).toBe(400)
    expect(prisma.pageView.create).toHaveBeenCalledTimes(1)
  })
})
