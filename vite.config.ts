import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `--mode single` gera uma página única, sem arquivos externos, para demonstração.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  resolve: { alias: Object.fromEntries(['html2canvas', 'dompurify', 'canvg'].map((m) => [m, new URL('./src/certificate/unused.ts', import.meta.url).pathname])) },
  build: mode === 'single' ? { outDir: 'dist-single' } : {},
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'], setupFiles: ['tests/setup.ts'] },
}))
