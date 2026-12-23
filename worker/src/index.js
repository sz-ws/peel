// Put this Worker's address in front of any page: https://<this worker>/https://example.com/article
// PLAN "free": the page is passed on with peel added to it, and peel reads it in the visitor's own browser.
// PLAN "paid": every page is opened in Kitesurf and read here, so curl and other programs get Markdown or JSON.
import { Problem } from './reader/problem.js'
import { passOn } from './free.js'

/** Cloudflare's browsers behind one switch: "kitesurf" (light, beta), "chromium", or "off". */
export function browser(env) {
  const engine = env.BROWSER_ENGINE ?? 'kitesurf'
  if (!env.BROWSER || engine === 'off') return undefined
  if (engine === 'chromium') return env.BROWSER
  if (engine !== 'kitesurf') throw new Problem(503, 'not_configured', 'BROWSER_ENGINE must be kitesurf, chromium or off.')
  return { quickAction: (action, { url }) => env.BROWSER.quickAction(action, { url, browser: 'kitesurf' }) }
}

async function readHere(request, env, ctx, get) {
  const { handle } = await import('./reader/index.js') // the model is unpacked only when it is used
  const inner = { KEY: env.KEY, OPEN: env.OPEN, READ_LIMIT: env.READ_LIMIT, RENDER_LIMIT: env.RENDER_LIMIT, BROWSER: browser(env) }
  const using = engine => { const headers = new Headers(request.headers); headers.set('x-engine', engine); return new Request(request, { headers }) }
  if (request.method !== 'GET' || !inner.BROWSER || request.headers.has('x-engine')) return handle(request, inner, ctx, { get })
  try { return await handle(using('browser'), inner, ctx, { get }) } catch (e) {
    if (e instanceof Problem && e.code !== 'render_failed') throw e
    console.warn(JSON.stringify({ event: 'browser_failed', error: String(e) })) // the plain page is better than nothing
    return handle(using('fetch'), { ...inner, READ_LIMIT: undefined }, ctx, { get })
  }
}

export async function answer(request, env, ctx, { get = fetch } = {}) {
  try {
    const plan = env.PLAN ?? 'free'
    if (plan === 'free') return await passOn(request, env, ctx, get)
    if (plan === 'paid') return await readHere(request, env, ctx, get)
    throw new Problem(503, 'not_configured', 'PLAN must be free or paid.')
  } catch (e) {
    const known = e instanceof Problem; if (!known) console.error(JSON.stringify({ event: 'unexpected', error: String(e), stack: e?.stack }))
    const p = known ? e : new Problem(500, 'internal', 'Something went wrong while reading.'), json = /json/i.test(request.headers.get('accept') ?? '')
    return new Response(json ? JSON.stringify({ error: { code: p.code, message: p.message } }) : `${p.message}\n`, { status: p.status, headers: { 'content-type': `${json ? 'application/json' : 'text/plain'}; charset=utf-8`, 'x-content-type-options': 'nosniff' } })
  }
}
export default { fetch: (request, env, ctx) => answer(request, env, ctx) }
