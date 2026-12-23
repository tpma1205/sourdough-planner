import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // GitHub Pages 的專案網址帶有 repo 名稱
  base: '/sourdough-planner/',
  plugins: [vue()],
  test: { dir: 'src' }, // worker/ 有自己的測試設定
})
