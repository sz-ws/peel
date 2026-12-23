// Runs inside the site's page, in the visitor's browser: read the page with peel, then show the article in its place.
import { parse } from '../../dist/parse.js'
import { peel } from '/peel.js'
import { toMarkdown } from '../src/reader/markdown.js'

const THIN = 200 // characters of text below which a page probably needs its own scripts
const root = document.documentElement, { peel: mode, peelUrl: url } = root.dataset, home = new URL(import.meta.url).origin
const zh = /^zh/i.test(navigator.language), T = zh ? { copy: '複製 Markdown', copied: '已複製', read: '讀取', none: '這個網頁沒有可讀的內文。' } : { copy: 'Copy Markdown', copied: 'Copied', read: 'Read', none: 'There is no text to read on this page.' }
const wait = ms => new Promise(done => setTimeout(done, ms))

function read() {
  const copy = root.cloneNode(true); for (const e of copy.querySelectorAll(`script[src^="${home}/"]`)) e.remove()
  for (const name of ['hidden', 'data-peel', 'data-peel-url']) copy.removeAttribute(name) // ours, not the site's: peel skips hidden text
  const html = copy.outerHTML; return { html, ...peel(html, { url }) }
}
/** Give the site's scripts up to eight seconds, or until the text stops growing. */
async function settled() {
  if (document.readyState !== 'complete') await Promise.race([new Promise(done => addEventListener('load', done, { once: true })), wait(6000)])
  let a = read()
  for (let i = 0, same = 0; i < 8 && same < 2; i++) { await wait(600); const b = read(); same = b.bodyText.length === a.bodyText.length && b.bodyText.length >= THIN ? same + 1 : 0; if (b.bodyText.length >= a.bodyText.length) a = b }
  return a
}

const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children.filter(c => c != null)); return e }
function body(a) {
  const { blocks } = parse(a.html), out = []; let list
  for (const b of a.blocks.map(i => blocks[i]).filter(Boolean)) {
    if (b.tag === 'li') { if (!list) out.push(list = el('ul')); list.append(el('li', { textContent: b.lines })); continue }
    list = null; out.push(el(/^h[1-6]$/.test(b.tag) ? `h${Math.max(2, +b.tag[1])}` : b.up.includes('blockquote') ? 'blockquote' : 'p', { textContent: b.lines }))
  }
  return out
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text) } catch { const t = el('textarea', { value: text }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove() }
}
/** Everything goes in as text, so nothing from the site is put back as HTML. */
function show(a) {
  const button = el('button', { type: 'button', textContent: T.copy, onclick: async () => { await copyText(`# ${a.title ?? ''}\n\n${toMarkdown(a.html, a.blocks)}\n`); button.textContent = T.copied; setTimeout(() => { button.textContent = T.copy }, 1500) } })
  const input = el('input', { value: url, spellcheck: false, ariaLabel: 'URL' }), form = el('form', { onsubmit: e => { e.preventDefault(); location.href = `${home}/${input.value.trim()}` } }, input, el('button', { textContent: T.read }))
  const by = [a.authors.join(zh ? '、' : ', '), a.publishedAt].filter(Boolean).join(' · ')
  const article = a.bodyText ? el('article', {}, el('h1', { textContent: a.title ?? '' }), el('p', { className: 'meta' }, by ? `${by} · ` : '', el('a', { href: url, rel: 'noreferrer', textContent: new URL(url).host })), ...body(a), button) : el('p', { className: 'say', textContent: T.none })
  const css = el('link', { rel: 'stylesheet', href: `${home}/reader.css` }), done = () => { root.hidden = false }
  css.onload = css.onerror = done
  for (const { name } of [...root.attributes]) if (name !== 'hidden') root.removeAttribute(name)
  root.lang = zh ? 'zh-Hant' : 'en'
  if (!root.isConnected) document.replaceChildren(root) // the site replaced the whole page
  root.replaceChildren(el('head', {}, el('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }), el('title', { textContent: a.title ?? 'peel' }), css), el('body', {}, el('header', {}, el('a', { className: 'tag', href: `${home}/` }, el('b', { textContent: 'peel' }), el('i', { textContent: ':' })), form), el('main', {}, article)))
}

document.open = document.write = document.writeln = () => {} // called this late, these would wipe the page
if (mode === 'live') show(await settled())
else { const a = read(); if (a.bodyText.length >= THIN) show(a); else location.replace(`${home}/live/${url}`) }
