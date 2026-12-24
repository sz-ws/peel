// GET /https://site/page -> the article as Markdown, or as JSON with "accept: application/json".
// POST / with HTML as the body -> the same, without fetching anything.
import { peel } from '../../../dist/peel.js'
import { Problem } from './problem.js'
import { admit, count, target } from './guard.js'
import { fetchPage, readAll, renderPage, toText } from './page.js'
import { toMarkdown } from './markdown.js'

const THIN = 200 // characters of body below which a page probably needs JavaScript
const CACHE_SECONDS = 3600
const HELP = `在網址前面加上這個服務的位址：
  /https://example.com/article

取得 JSON：
  加上標頭 accept: application/json

直接給 HTML：
  POST / ，內容為 HTML，可加 ?url= 註明原網址
`
const wantsJson = request => /application\/json/i.test(request.headers.get('accept') ?? '')
const reply = (text, type, status = 200, extra = {}) => new Response(text, { status, headers: { 'content-type': `${type}; charset=utf-8`, 'x-content-type-options': 'nosniff', vary: 'accept', ...extra } })

export const read = (html, url) => {
  const { blocks, ...article } = peel(html, { url })
  return { url, ...article, markdown: toMarkdown(html, blocks) }
}
const flat = s => String(s).replace(/\s+/g, ' ')
function show(a, json) {
  if (json) return reply(JSON.stringify(a, null, 2), 'application/json')
  const head = [['Title', a.title], ['Author', a.authors.join('、')], ['Published', a.publishedAt], ['URL', a.url]].filter(([, v]) => v).map(([k, v]) => `${k}: ${flat(v)}`)
  return reply(`${head.join('\n')}\n\n${a.markdown}\n`, 'text/markdown')
}

/** Plain request first; open a browser only when hardly any text came back. `keep` is false when the browser was needed but unavailable. */
async function readUrl(start, { env, who, ownHost, engine, get, parse }) {
  const { url, html } = await fetchPage(start, ownHost, get)
  const plain = await parse(html, url.href)
  if (engine === 'fetch' || engine !== 'browser' && plain.bodyText.length >= THIN || !env.BROWSER) return { article: plain, keep: true }
  try {
    await count(env.RENDER_LIMIT, who)
    const rendered = await parse(await renderPage(url, env.BROWSER), url.href)
    return { article: engine === 'browser' || rendered.bodyText.length > plain.bodyText.length ? rendered : plain, keep: true }
  } catch (e) {
    if (engine === 'browser') throw e
    console.warn(JSON.stringify({ event: 'render_skipped', host: url.host, error: String(e) }))
    return { article: plain, keep: false }
  }
}

// `parse` is how a page becomes an article. A server with other callers to answer passes one that runs `read` off its main thread, with a time limit.
export async function handle(request, env, ctx, { get = fetch, cache = globalThis.caches?.default, parse = read } = {}) {
  const here = new URL(request.url), raw = request.url.slice(here.origin.length + 1), json = wantsJson(request)
  if (request.method === 'POST' && here.pathname === '/') {
    await count(env.READ_LIMIT, await admit(request, env))
    const html = toText(await readAll(request.body), request.headers.get('content-type') ?? '')
    if (!html.trim()) throw new Problem(400, 'empty', '沒有收到 HTML。')
    return show(await parse(html, here.searchParams.get('url') ?? ''), json)
  }
  if (request.method !== 'GET') throw new Problem(405, 'method', '只支援 GET 與 POST。')
  if (here.pathname === '/') return reply(HELP, 'text/plain')
  if (/^(favicon\.ico|robots\.txt)$/.test(raw)) return reply('', 'text/plain', 404)

  const who = await admit(request, env)
  await count(env.READ_LIMIT, who)
  const url = target(raw, here.host), asked = request.headers.get('x-engine'), engine = ['fetch', 'browser'].includes(asked) ? asked : 'auto'
  const key = new Request(`${here.origin}/cache?${new URLSearchParams({ u: url.href, f: json ? 'json' : 'md', e: engine })}`)
  const hit = request.headers.get('x-no-cache') ? null : await cache?.match(key)
  if (hit) { const res = new Response(hit.body, hit); res.headers.set('vary', 'accept'); res.headers.set('cache-control', 'private, no-cache'); return res }
  const { article, keep } = await readUrl(url, { env, who, ownHost: here.host, engine, get, parse }), res = show(article, json)
  if (cache && keep) {
    const copy = new Response(res.clone().body, res)
    copy.headers.set('cache-control', `max-age=${CACHE_SECONDS}`)
    copy.headers.delete('vary') // the format is already part of the key
    ctx.waitUntil(cache.put(key, copy))
  }
  return res
}

export default {
  async fetch(request, env, ctx) {
    try { return await handle(request, env, ctx) } catch (e) {
      const known = e instanceof Problem
      if (!known) console.error(JSON.stringify({ event: 'unexpected', error: String(e), stack: e?.stack }))
      const p = known ? e : new Problem(500, 'internal', '讀取時發生錯誤。')
      return wantsJson(request) ? reply(JSON.stringify({ error: { code: p.code, message: p.message } }), 'application/json', p.status) : reply(`${p.message}\n`, 'text/plain', p.status)
    }
  }
}
