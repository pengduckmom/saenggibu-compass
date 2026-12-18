import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base: './' → GitHub Pages(하위 경로)와 Vercel 어디에 올려도 열리도록 상대 경로로 빌드
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // AI 라이브러리는 필요할 때만 불러오므로, 개발 서버가 도중에 새로고침하지 않도록 미리 준비해 둡니다.
  optimizeDeps: { include: ['@anthropic-ai/sdk', '@google/genai', 'openai', 'pdfjs-dist', 'papaparse'] },
})
