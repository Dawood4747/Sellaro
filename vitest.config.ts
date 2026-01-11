import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
  },
  resolve: {
    alias: {
      '@ecommerce/ui': resolve(__dirname, './packages/ui'),
      '@ecommerce/database': resolve(__dirname, './packages/database'),
      '@ecommerce/api': resolve(__dirname, './packages/api'),
    },
  },
})