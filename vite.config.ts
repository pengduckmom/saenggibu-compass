import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base: './' → GitHub Pages(하위 경로)와 Vercel 어디에 올려도 열리도록 상대 경로로 빌드
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
