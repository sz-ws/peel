// The free plan: pass the page on with peel added in front of it. The bytes are streamed and never read here.
import { admit, count, target } from './reader/guard.js'
import { MAX_BYTES } from './reader/page.js'
import { Problem } from './reader/problem.js'

const ASK = { 'user-agent': 'Mozilla/5.0 (compatible; article-reader/1.0)', accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'accept-language': 'zh-TW,zh;q=0.9,en;q=0.8' }
const MAX_HOPS = 5, TIMEOUT = 15_000
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const ZH = { Read: '讀取', Open: '開啟', Key: '金鑰', key_required: '需要金鑰。', wrong_key: '金鑰不正確。', not_configured: '服務尚未設定金鑰。', too_many_requests: '讀取太頻繁，請一分鐘後再試。', bad_url: '網址格式不正確。', blocked_url: '這個網址不能讀取。', site_refused: '對方網站拒絕了這次讀取。', not_html: '這個網址不是網頁。', too_large: '網頁超過 5 MB。', site_timeout: '對方網站太久沒有回應。', site_unreachable: '連不上對方網站。', too_many_redirects: '對方網站轉址太多次。' }
const EN = { key_required: 'A key is needed.', wrong_key: 'That key is not right.', not_configured: 'This Worker has no key set yet.', too_many_requests: 'Too many pages. Try again in a minute.', bad_url: 'That is not a valid address.', blocked_url: 'This address cannot be read.' }

/** The address bar, and the key when one is needed. Works without any script. */
function front(request, { status = 200, problem, address = '' } = {}) {
  const zh = /^zh/i.test(request.headers.get('accept-language') ?? ''), t = s => zh ? ZH[s] ?? s : s, ask = ['key_required', 'wrong_key'].includes(problem?.code)
  const html = `<!doctype html><html lang="${zh ? 'zh-Hant' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>peel</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/reader.css">
<header><a class="tag" href="/"><b>peel</b><i>:</i></a><form action="/"><input name="url" value="${esc(address)}" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://" aria-label="URL" required${ask ? '' : ' autofocus'}><button>${t('Read')}</button></form></header>
<main>${problem ? `<p class="say">${esc(zh ? ZH[problem.code] ?? problem.message : EN[problem.code] ?? problem.message)}</p>` : ''}${ask ? `<form method="post" action="/key"><input type="hidden" name="url" value="${esc(address)}"><input name="key" type="password" autocomplete="current-password" placeholder="${t('Key')}" aria-label="${t('Key')}" required autofocus><button>${t('Open')}</button></form>` : ''}</main></html>`
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'self'; img-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'", 'referrer-policy': 'same-origin', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' } })
}

async function open(start, ownHost, get) {
  let url = start
  const signal = AbortSignal.timeout(TIMEOUT)
  try {
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      const res = await get(url.href, { headers: ASK, redirect: 'manual', signal }), drop = () => res.body?.cancel()
      const next = res.status >= 300 && res.status < 400 && res.headers.get('location')
      if (next) { await drop(); url = target(new URL(next, url).href, ownHost); continue }
      const type = res.headers.get('content-type') ?? ''
      if (!res.ok) { await drop(); throw new Problem(502, 'site_refused', `The site answered ${res.status}.`) }
      if (type && !/html/i.test(type)) { await drop(); throw new Problem(415, 'not_html', 'This address is not a web page.') }
      if (+res.headers.get('content-length') > MAX_BYTES) { await drop(); throw new Problem(413, 'too_large', 'The page is over 5 MB.') }
      return { url, type, body: res.body ?? new Response('').body }
    }
  } catch (e) {
    if (e instanceof Problem) throw e
    if (e?.name === 'TimeoutError') throw new Problem(504, 'site_timeout', 'The site took too long to answer.')
    throw new Problem(502, 'site_unreachable', 'The site could not be reached.')
  }
  throw new Problem(502, 'too_many_redirects', 'The site redirects too many times.')
}

/** The site's page with peel in front. "live" lets the site's own scripts run first, for pages that build themselves. */
function inject({ url, type, body }, { origin, live, ctx }) {
  const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(type)?.[1]
  const start = `<!doctype html><html hidden data-peel="${live ? 'live' : 'still'}" data-peel-url="${esc(url.href)}"><head><script type="module" src="${origin}/peel.js"></script><script type="module" src="${origin}/inject.js"></script><base href="${esc(url.href)}">`
  const { readable, writable } = new TransformStream()
  ctx.waitUntil((async () => { const w = writable.getWriter(); await w.write(new TextEncoder().encode(start)); w.releaseLock(); await body.pipeTo(writable) })().catch(() => {}))
  // "sandbox" gives the page an origin of its own, so nothing in it can reach this Worker's cookie or read other pages through it.
  const csp = `sandbox allow-scripts; frame-ancestors 'none'${live ? '' : `; default-src 'none'; script-src ${origin}; style-src ${origin}`}`
  return new Response(readable, { headers: { 'content-type': `text/html${charset ? `; charset=${charset}` : ''}`, 'content-security-policy': csp, 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' } })
}

const cookieKey = request => /(?:^|;\s*)key=([^;]+)/.exec(request.headers.get('cookie') ?? '')?.[1]
/** Browsers cannot send an authorization header when a page is opened, so the key travels in a cookie. */
const signed = (request, key) => { const headers = new Headers(request.headers); if (key && !headers.has('authorization')) headers.set('authorization', `Bearer ${decodeURIComponent(key)}`); return new Request(request.url, { headers }) }

export async function passOn(request, env, ctx, get) {
  const here = new URL(request.url), path = request.url.slice(here.origin.length)
  if (/^\/(favicon\.ico|robots\.txt)$/.test(here.pathname)) return new Response(null, { status: 404 })
  if (request.method === 'POST' && here.pathname === '/key') {
    const form = await request.formData(), key = encodeURIComponent(String(form.get('key') ?? '').trim()), address = String(form.get('url') ?? '')
    await count(env.READ_LIMIT, `key:${request.headers.get('cf-connecting-ip')}`)
    try { await admit(signed(new Request(here), key), { KEY: env.KEY }) } catch { return front(request, { status: 401, problem: { code: 'wrong_key' }, address }) }
    return new Response(null, { status: 303, headers: { location: `/${address}`, 'set-cookie': `key=${key}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` } })
  }
  if (request.method !== 'GET') throw new Problem(405, 'method', 'Only GET works here.')
  if (!/text\/html/i.test(request.headers.get('accept') ?? '')) throw new Problem(406, 'browser_only', 'On the free plan, open this address in a browser. For curl and other programs, set PLAN to paid.')
  if (here.pathname === '/') { const to = here.searchParams.get('url')?.trim(); return to ? new Response(null, { status: 303, headers: { location: `/${to}` } }) : front(request) }
  const live = path.startsWith('/live/'), address = path.slice(live ? 6 : 1)
  try {
    const who = await admit(signed(request, cookieKey(request)), env); await count(env.READ_LIMIT, who)
    return inject(await open(target(address, here.host), here.host, get), { origin: here.origin, live, ctx })
  } catch (e) { if (!(e instanceof Problem)) throw e; return front(request, { status: e.status, problem: e, address }) }
}
