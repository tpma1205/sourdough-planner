// cf 只認這個檔名。裡面沒有用到 TypeScript 的語法。
import { bindings, defineConfig, exports } from 'cf/config'
import * as entrypoint from './src/index.js' with { type: 'cf-worker' }

const name = 'sourdough-planner'

export default defineConfig({
  worker: {
    name,
    entrypoint,
    compatibilityDate: '2026-12-17',
    workersDev: true,
    exports: { Store: exports.durableObject({ storage: 'sqlite' }) },
    env: { STORE: bindings.durableObject({ worker: name, exportName: 'Store' }) },
  },
})
