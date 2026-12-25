import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the build also runs inside an app or a subfolder.
  base: './',
  // Inline the font.
  build: { assetsInlineLimit: 100_000, chunkSizeWarningLimit: 2000 },
  test: { include: ['src/**/*.test.ts'] },
})
