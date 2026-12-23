// Which addresses the service may open, and who may use it.
import { Problem } from './problem.js'

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^192\.0\.0\./, /^198\.1[89]\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^(22[4-9]|2[3-5]\d)\./]
const LOCAL_NAME = /(^|\.)(localhost|local|internal|lan|home|corp|test|invalid|onion|arpa)$/

/** The same rules for requests a page makes inside the browser, as patterns over the full address. */
export const BROWSER_BLOCKS = [
  String.raw`^https?://(?=[\d.]+([:/?#]|$))(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.`,
  String.raw`^https?://\[`,
  String.raw`^https?://([^/?#]*\.)?(localhost|local|internal|lan|home|corp|test|invalid|onion|arpa)\.*([:/?#]|$)`,
  String.raw`^https?://[^/?#]*:\d+([/?#]|$)`,
  '^(file|ftp):'
]

/** Turn "https://site/page", "https:/site/page" or "site/page" into a URL that is safe to fetch. */
export function target(raw, ownHost) {
  const text = /^[a-z][a-z\d+.-]*:\//i.test(raw) ? raw.replace(/^(https?):\/+/i, '$1://') : `https://${raw}`
  let url
  try { url = new URL(text) } catch { throw new Problem(400, 'bad_url', '網址格式不正確。') }
  if (!/^https?:$/.test(url.protocol)) throw new Problem(400, 'bad_url', '只支援 http 與 https 網址。')
  const host = url.hostname.toLowerCase().replace(/\.+$/, '')
  const blocked = url.port || url.username || url.password || host.startsWith('[') || !host.includes('.') || LOCAL_NAME.test(host) || PRIVATE_V4.some(r => /^[\d.]+$/.test(host) && r.test(host))
  if (blocked || host === ownHost.toLowerCase().replace(/(\.+)?(:\d+)?$/, '')) throw new Problem(400, 'blocked_url', '這個網址不能讀取。')
  url.hash = ''
  return url
}

const digest = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([digest(a), digest(b)])
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0
}

/** One home or server usually owns a whole IPv6 /64, so count those together. */
export function network(ip) {
  if (!ip?.includes(':')) return ip ?? 'unknown'
  const [left, right] = ip.toLowerCase().split('::'), a = left ? left.split(':') : [], b = right ? right.split(':') : []
  const all = right === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]
  return all.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':')
}

/** Returns the name to count requests against. Refuses everyone when neither KEY nor OPEN is configured. */
export async function admit(request, env) {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (env.KEY && token && await sameSecret(token, env.KEY)) return 'key'
  if (env.OPEN === 'yes') return `ip:${network(request.headers.get('cf-connecting-ip'))}`
  throw env.KEY ? new Problem(401, 'key_required', '需要金鑰：Authorization: Bearer <金鑰>') : new Problem(503, 'not_configured', '服務尚未設定金鑰。')
}

export async function count(limiter, who) {
  if (limiter && !(await limiter.limit({ key: who })).success) throw new Problem(429, 'too_many_requests', '讀取太頻繁，請一分鐘後再試。')
}
