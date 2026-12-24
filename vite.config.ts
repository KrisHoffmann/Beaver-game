import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths, so the build also runs inside an app or a subfolder.
  base: './',
  // Inline the font.
  build: { assetsInlineLimit: 100_000, chunkSizeWarningLimit: 2000 },
})
