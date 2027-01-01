import { vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  default: {
    sermon: { findMany: vi.fn() },
    column: { findMany: vi.fn() },
    praiseConti: { findMany: vi.fn() },
    prayerRequest: { findMany: vi.fn(), create: vi.fn() },
    pageView: { create: vi.fn() },
    rateLimit: { deleteMany: vi.fn() },
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
  },
}))
