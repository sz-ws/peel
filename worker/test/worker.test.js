import test from 'node:test'; import assert from 'node:assert/strict'; import { answer } from '../src/index.js'
const body = '<p>早上六點，鐵門拉起一半，老闆先把昨晚泡好的紅豆倒進銅鍋，慢慢攪到冒泡為止。</p>'.repeat(9), PAGE = `<title>港邊的冰店</title><article><h1>港邊的冰店撐過第四十個夏天</h1>${body}</article>`
const html = (h, headers) => new Response(h, { headers: { 'content-type': 'text/html', ...headers } }), ctx = { waitUntil() {} }, never = () => assert.fail('nothing should be fetched')
const ask = (p, env, get = never, headers = {}, init = {}) => answer(new Request('https://w.example' + p, { ...init, headers }), env, ctx, { get }), visit = (p, env, get, headers) => ask(p, env, get, { accept: 'text/html', ...headers })
const FREE = { PLAN: 'free', OPEN: 'yes' }, PAID = { PLAN: 'paid', OPEN: 'yes' }
const kite = (got, page = PAGE) => ({ quickAction: async (a, o) => { got.push([a, o.browser]); return typeof page === 'function' ? page() : html(page) } })

test('free: the page comes back untouched, with peel in front', async () => {
  const bytes = new Uint8Array([60, 112, 62, 0xa4, 0xa4]), r = await visit('/https://example.com/a?b=c', FREE, async u => { assert.equal(u, 'https://example.com/a?b=c'); return html(bytes, { 'content-type': 'text/html; charset=big5', 'set-cookie': 'a=b' }) })
  const out = new Uint8Array(await r.arrayBuffer()), start = new TextDecoder().decode(out.slice(0, -5))
  assert.deepEqual(out.slice(-5), bytes); assert.match(start, /src="https:\/\/w\.example\/inject\.js"/); assert.match(start, /<base href="https:\/\/example\.com\/a\?b=c">$/)
  assert.equal(r.headers.get('content-type'), 'text/html; charset=big5'); assert.equal(r.headers.get('set-cookie'), null)
})
test('free: the page cannot act as this Worker, and its own scripts run only under /live/', async () => {
  const csp = async p => (await visit(p, FREE, async () => html('x'))).headers.get('content-security-policy')
  assert.match(await csp('/https://example.com/'), /^sandbox allow-scripts;.*script-src https:\/\/w\.example;/); const live = await csp('/live/https://example.com/'); assert.match(live, /^sandbox allow-scripts;/); assert.doesNotMatch(live, /script-src|allow-same-origin/)
})
test('free: an address cannot break out of the added HTML', async () => { const t = await (await visit('/https://example.com/%22%3E?"><script>', FREE, async () => html(''))).text(); assert.equal(t.match(/<script/g).length, 2) })
test('free: private addresses are refused, also after a redirect; so are huge pages', async () => {
  assert.equal((await visit('/http://192.168.1.1/', FREE)).status, 400); assert.equal((await visit('/https://example.com/', FREE, async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }))).status, 400)
  assert.equal((await visit('/https://example.com/', FREE, async () => html('x', { 'content-length': '9999999' }))).status, 413)
})
test('free: a key opens it once and is kept in a cookie scripts cannot see', async () => {
  const env = { PLAN: 'free', KEY: 'a+b/c=' }, send = key => ask('/key', env, never, {}, { method: 'POST', body: new URLSearchParams({ key, url: 'https://example.com/a' }) })
  assert.match(await (await visit('/https://example.com/a', env)).text(), /action="\/key"/); assert.equal((await send('no')).status, 401)
  const r = await send('a+b/c='), cookie = r.headers.get('set-cookie'); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/https://example.com/a'); assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/)
  assert.equal((await visit('/https://example.com/a', env, async () => html('x'), { cookie: cookie.split(';')[0] })).status, 200)
})
test('free: programs are told to use the paid plan', async () => { const r = await ask('/https://example.com/a', FREE); assert.equal(r.status, 406); assert.match(await r.text(), /PLAN/) })
test('closed until KEY or OPEN is set, on both plans', async () => { for (const PLAN of ['free', 'paid']) { assert.equal((await visit('/https://example.com/a', { PLAN })).status, 503); assert.equal((await visit('/https://example.com/a', { PLAN, KEY: 'k' })).status, 401) } })
test('paid: every page goes through Kitesurf and comes back as Markdown', async () => { const got = [], r = await ask('/https://example.com/a', { ...PAID, BROWSER: kite(got) }, async () => html(PAGE)); assert.match(await r.text(), /紅豆/); assert.deepEqual(got, [['content', 'kitesurf']]) })
test('paid: Chromium if asked for, and the plain page when there is no browser or it fails', async () => {
  const got = []; await ask('/https://example.com/a', { ...PAID, BROWSER: kite(got), BROWSER_ENGINE: 'chromium' }, async () => html(PAGE)); assert.deepEqual(got, [['content', undefined]])
  for (const env of [{ BROWSER_ENGINE: 'off' }, { BROWSER: kite([], () => new Response('no', { status: 500 })) }, { BROWSER: kite([], () => { throw new Error('down') }) }]) assert.match(await (await ask('/https://example.com/a', { ...PAID, ...env }, async () => html(PAGE))).text(), /紅豆/)
})
test('a misspelled setting says so', async () => assert.match(await (await ask('/https://example.com/a', { PLAN: 'pro' })).text(), /PLAN/))
