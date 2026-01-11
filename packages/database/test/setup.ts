// Test setup file for database tests
import { beforeAll, afterAll } from 'vitest'

beforeAll(async () => {
  // Global test setup
  console.log('Setting up database tests...')
})

afterAll(async () => {
  // Global test cleanup
  console.log('Cleaning up database tests...')
})