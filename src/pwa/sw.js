// 讓網頁沒有網路也能開啟的 service worker。建置時由 plugin.js 填入檔案清單和版本。
// 只處理這個網頁自己的檔案；資料服務在別的網域，它的請求不經過這裡，也不會存進快取。
const VERSION = '__VERSION__'
const FILES = __FILES__
const PREFIX = 'sourdough-planner-page-' // 快取和同網域的其他專案共用，只清自己的
const CACHE = PREFIX + VERSION
const PAGE = self.registration.scope // https://…/sourdough-planner/

// 每一次等待都有期限，網路或快取卡住時也不會一直停在空白畫面
const PAGE_LIMIT = 2_000
const CACHE_LIMIT = 1_000
const SLOW_CACHE_LIMIT = 15_000 // 離線時快取是唯一的來源，讀得慢也要等
const INSTALL_LIMIT = 60_000 // 在背景進行，沒有人在等

const within = (limit, work) => Promise.race([
  work,
  new Promise((_, reject) => { setTimeout(() => reject(new Error('太久')), limit) }),
])

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(install())
})

self.addEventListener('activate', (event) => {
  // 啟用完成之前，網頁的請求都在等，所以清舊快取也有期限；沒清完的下一版再清
  event.waitUntil(within(CACHE_LIMIT, removeOldCaches()).catch(() => {}).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(PAGE)) return
  event.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(request))
})

async function install() {
  const signal = AbortSignal.timeout(INSTALL_LIMIT)
  const cache = await caches.open(CACHE)
  await cache.addAll([PAGE, ...FILES.map((file) => new URL(file, PAGE))].map((url) => new Request(url, { cache: 'no-cache', signal })))

  // 剛發布時，伺服器可能一部分還是上一版。湊不齊就不安裝，之後再試
  const page = await cache.match(PAGE)
  if ((await missingFiles(await page.text(), cache)).length) throw new Error('網頁和檔案不是同一版')
}

async function removeOldCaches() {
  const old = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE)
  await Promise.all(old.map((key) => caches.delete(key)))
}

const openPage = (request) => within(PAGE_LIMIT, latestPage())
  .catch(() => storedOrFetched(PAGE, request))

const openFile = (request) => storedOrFetched(request, request)

// 先用快取。沒有存或太久沒有回應時，快取和網路一起等，誰先成功就用誰
function storedOrFetched(file, request) {
  const stored = storedFile(file)
  return within(CACHE_LIMIT, stored).catch(() => {
    const fetched = fetch(request)
    const succeeded = fetched.then((response) => {
      if (!response.ok) throw new Error(`網頁回應 ${response.status}`)
      return response
    })
    return Promise.any([within(SLOW_CACHE_LIMIT, stored), succeeded]).catch(() => fetched)
  })
}

// 有新版就直接用新版。它需要的檔案也要在期限內拿齊，不然會開出空白的網頁
async function latestPage() {
  const signal = AbortSignal.timeout(PAGE_LIMIT)
  const response = await fetch(PAGE, { cache: 'no-cache', signal })
  if (!response.ok) throw new Error(`網頁回應 ${response.status}`)
  const html = await response.text()

  const cache = await caches.open(CACHE)
  const missing = await missingFiles(html, cache)
  await cache.addAll(missing.map((url) => new Request(url, { signal })))
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

async function missingFiles(html, cache) {
  const urls = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]*)"/g)].map(([, url]) => url)
  const stored = await Promise.all(urls.map((url) => cache.match(url)))
  return urls.filter((_, index) => !stored[index])
}

async function storedFile(request) {
  const response = await caches.match(request, { cacheName: CACHE, ignoreVary: true })
  if (!response) throw new Error('沒有存這個檔案')
  return response
}
