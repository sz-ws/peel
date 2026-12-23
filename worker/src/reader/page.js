// Get the HTML of a page: a plain request, or a real browser for pages that build themselves with JavaScript.
import { Problem } from './problem.js'
import { BROWSER_BLOCKS, target } from './guard.js'

export const MAX_BYTES = 5 * 1024 * 1024
const MAX_HOPS = 5, TIMEOUT = 15_000
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; article-reader/1.0)', accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'accept-language': 'zh-TW,zh;q=0.9,en;q=0.8' }

/** Read a body, giving up once it passes the size limit. */
export async function readAll(body) {
  if (!body) return new Uint8Array()
  const parts = [], reader = body.getReader()
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_BYTES) { await reader.cancel(); throw new Problem(413, 'too_large', '網頁超過 5 MB。') }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const p of parts) { all.set(p, at); at += p.length }
  return all
}

/** Older Chinese sites still use Big5 or GBK: trust the header first, then the <meta> tag. */
export function toText(bytes, contentType = '') {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096))
  const name = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1] ?? 'utf-8'
  try { return new TextDecoder(name).decode(bytes) } catch { return new TextDecoder().decode(bytes) }
}

export async function fetchPage(start, ownHost, get = fetch) {
  let url = start
  const signal = AbortSignal.timeout(TIMEOUT)
  try {
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      const res = await get(url.href, { headers: HEADERS, redirect: 'manual', signal })
      const next = res.status >= 300 && res.status < 400 && res.headers.get('location')
      if (next) { await res.body?.cancel(); url = target(new URL(next, url).href, ownHost); continue }
      if (!res.ok) { await res.body?.cancel(); throw new Problem(502, 'site_refused', `對方網站回應 ${res.status}。`) }
      const type = res.headers.get('content-type') ?? ''
      if (type && !/html/i.test(type)) { await res.body?.cancel(); throw new Problem(415, 'not_html', '這個網址不是網頁。') }
      return { url, html: toText(await readAll(res.body), type) }
    }
  } catch (e) {
    if (e instanceof Problem) throw e
    if (e?.name === 'TimeoutError') throw new Problem(504, 'site_timeout', '對方網站太久沒有回應。')
    console.error(JSON.stringify({ event: 'fetch_failed', host: url.host, error: String(e) }))
    throw new Problem(502, 'site_unreachable', '連不上對方網站。')
  }
  throw new Problem(502, 'too_many_redirects', '對方網站轉址太多次。')
}

export async function renderPage(url, browser) {
  const res = await browser.quickAction('content', { url: url.href, rejectRequestPattern: BROWSER_BLOCKS, rejectResourceTypes: ['image', 'media', 'font'], gotoOptions: { waitUntil: 'networkidle2', timeout: 30_000 } })
  if (!res.ok) { await res.body?.cancel(); throw new Problem(502, 'render_failed', '瀏覽器無法開啟這個網頁。') }
  const text = toText(await readAll(res.body), 'charset=utf-8')
  if (!/json/i.test(res.headers.get('content-type') ?? '')) return text
  const { result } = JSON.parse(text)
  return typeof result === 'string' ? result : ''
}
