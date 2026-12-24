// 啟用 service worker，並讓開著的網頁換到新版。
// 換新版要重新載入，所以有還沒存的輸入時（canReload() 是 false）先不換，等回到前景或換畫面時再看一次。
export async function registerServiceWorker(canReload) {
  const { serviceWorker } = navigator
  if (!serviceWorker) return

  let registration = null
  let isOutdated = false
  const reloadIfSafe = () => { if (isOutdated && canReload()) location.reload() }

  serviceWorker.addEventListener('controllerchange', async () => {
    await activated(serviceWorker.controller)
    isOutdated = !(await caches.match(import.meta.url)) // 啟用後只留新版的檔案，找不到自己就是舊版
    reloadIfSafe()
  })

  addEventListener('hashchange', () => setTimeout(reloadIfSafe)) // 等原本的畫面收掉
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    reloadIfSafe()
    registration?.update().catch(() => {}) // iPhone 從背景回來不會重新載入，要自己檢查；離線時下次再說
  })

  registration = await serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .catch(() => null) // 沒有它網頁一樣能用，只是離線時打不開
}

function activated(worker) {
  return new Promise((resolve) => {
    const check = () => { if (worker.state !== 'activating') resolve() }
    worker.addEventListener('statechange', check)
    check()
  })
}
