import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' => the build works from any static host or sub-folder (Vercel, Netlify, GitHub Pages, S3)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2020', chunkSizeWarningLimit: 3000 },
})
