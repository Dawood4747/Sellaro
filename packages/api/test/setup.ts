import { beforeAll, afterAll, afterEach, vi } from 'vitest'

// Mock Prisma client
export const prismaMock = {
  cart: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  cartItem: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
  product: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  productVariant: {
    findUnique: vi.fn(),
  },
  order: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  category: {
    count: vi.fn(),
  },
}

// Mock the Prisma client module
vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => prismaMock),
}))

beforeAll(async () => {
  // Setup test environment
})

afterEach(() => {
  // Reset all mocks after each test
  vi.clearAllMocks()
})

afterAll(async () => {
  // Cleanup after all tests
})