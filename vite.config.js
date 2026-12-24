import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { serviceWorker } from './src/pwa/plugin.js'

export default defineConfig({
  // GitHub Pages 的專案網址帶有 repo 名稱
  base: '/sourdough-planner/',
  plugins: [vue(), serviceWorker()],
  test: { dir: 'src' }, // worker/ 有自己的測試設定
})
