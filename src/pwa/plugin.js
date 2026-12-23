// 建置時把 sw.js 填好檔案清單和版本，放到網頁的根目錄。開發伺服器沒有 service worker。
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const TEMPLATE = new URL('./sw.js', import.meta.url)

export function serviceWorker() {
  let publicDir

  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(config) { publicDir = config.publicDir },

    generateBundle(_, bundle) {
      const contents = {
        ...Object.fromEntries(Object.values(bundle).map((file) => [file.fileName, file.code ?? file.source])),
        ...Object.fromEntries(readdirSync(publicDir).map((name) => [name, readFileSync(join(publicDir, name))])), // 沒有子資料夾
      }
      const names = Object.keys(contents).sort()
      const hash = createHash('sha256')
      for (const name of names) hash.update(name).update(contents[name])

      // 網頁本身以網址的 / 存；支援 service worker 的瀏覽器都用 woff2，不會用到 woff
      const files = names.filter((name) => name !== 'index.html' && !name.endsWith('.woff'))
      const source = readFileSync(TEMPLATE, 'utf8')
        .replace('__VERSION__', () => hash.digest('hex').slice(0, 12))
        .replace('__FILES__', () => JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}
