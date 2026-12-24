// Draw the README's charts and tables from benchmarks/history.json: node scripts/charts.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const at = (...p) => path.join(import.meta.dirname, '..', ...p), history = JSON.parse(readFileSync(at('benchmarks/history.json'), 'utf8'))
// "rich" is webxtract asked for Markdown as well, its better mode.
const theirs = v => v.version.startsWith('webxtract'), rival = history.filter(theirs).at(-1), RIVAL = rival.version.replace(' rich', ''), other = rival.scores, latest = history.filter(v => !theirs(v)).at(-1), ours = latest.scores
const pct = ([right, all]) => (100 * right / all).toFixed(1)
const T = {
  en: { file: 'README.md', fields: { title: 'Title', date: 'Date', authors: 'Authors', body: 'Text', all: 'All four right' }, article: 'Is it an article?', corner: 'Field', zh: 'Chinese', en: 'English',
    groups: { zhMedia: 'Chinese news', zhBlogs: 'Chinese blogs', enMedia: 'English news', enBlogs: 'English blogs' }, head: 'Articles read correctly', sub: `Share of pages, %. ${latest.pages.toLocaleString('en')} pages from ${latest.hosts} sites not used in training.`, more: 'News and blogs' },
  zh: { file: 'README.zh-TW.md', fields: { title: '標題', date: '日期', authors: '作者', body: '正文', all: '四欄全對' }, article: '是否為文章', corner: '欄位', zh: '中文', en: '英文',
    groups: { zhMedia: '中文媒體', zhBlogs: '中文部落格', enMedia: '英文媒體', enBlogs: '英文部落格' }, head: '文章擷取正確率', sub: `答對的網頁比例（%）。共 ${latest.pages.toLocaleString('en')} 頁、${latest.hosts} 個網站，未用於訓練。`, more: '媒體與部落格' }
}
// Drawn like the plates on pond.sz.ws. The type is embedded: an image on GitHub cannot load fonts.
const INK = {
  light: { paper: '#D5DEE0', ink: '#2F2D2D', mute: '#464C4E', peel: '#D9693F', other: '#8A979B' },
  dark: { paper: '#3E4546', ink: '#F4EADA', mute: '#C9C2B5', peel: '#E27B50', other: '#929EA1' }
}
const font = (name, file, weight) => `@font-face{font-family:"${name}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(at('assets/fonts', file)).toString('base64')}) format("woff2")}`
const FONTS = font('Newsreader', 'newsreader.woff2', 400) + font('JetBrains Mono', 'jetbrains-mono.woff2', '400 700')
const W = 840, H = 660, LEFT = 66, RIGHT = 24, PLOT = 160, BAR = 24, GAP = 12, SLOT = (W - LEFT - RIGHT) / 5
function chart(t, c) {
  const out = [], text = (x, y, s, cls = '', o = '') => out.push(`<text x="${x}" y="${y}" class="${cls}" ${o}>${s}</text>`), box = (x, y, w, h, fill) => out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`)
  text(24, 36, 'Fig 1', 'm s'); box(W - 131, 21, 88, 22, c.ink); box(W - 40, 21, 16, 22, c.ink)
  text(W - 87, 36, 'pond.sz.ws', 'm i', 'text-anchor="middle"'); text(W - 32, 36, ':', 'm i', 'text-anchor="middle"')
  text(24, 84, t.head, 'h'); text(24, 110, t.sub, 'm s')
  box(24, 129, 12, 12, c.peel); text(44, 140, `peel ${latest.version}`, 'm b'); box(150, 129, 12, 12, c.other); text(170, 140, RIVAL, 'm')
  ;['zh', 'en'].forEach((lang, i) => {
    const top = 210 + i * 238, base = top + PLOT, y = v => base - v / 100 * PLOT
    text(24, top - 28, t[lang], 'l')
    for (const v of [50, 100]) out.push(`<path d="M${LEFT} ${y(v)}H${W - RIGHT}" stroke="${c.ink}" stroke-opacity=".18"/>`)
    for (const v of [0, 50, 100]) text(LEFT - 10, y(v) + 4, v, 'm s', 'text-anchor="end"')
    Object.entries(t.fields).forEach(([f, name], n) => {
      const mid = LEFT + SLOT * (n + .5)
      for (const [scores, x, color, cls] of [[ours, mid - GAP / 2 - BAR, c.peel, 'v b'], [other, mid + GAP / 2, c.other, 'v s']]) {
        const v = pct(scores[lang][f]), h = y(+v)
        box(x, +h.toFixed(1), BAR, +(base - h).toFixed(1), color); text(x + BAR / 2, +(h - 7).toFixed(1), v, cls, 'text-anchor="middle"')
      }
      text(mid, base + 21, name, 'm', 'text-anchor="middle"')
    })
    out.push(`<path d="M${LEFT} ${base}H${W - RIGHT}" stroke="${c.ink}"/>`)
  })
  const cjk = '"Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif'
  const css = `${FONTS}text{fill:${c.ink}}.h{font:400 32px Newsreader,Georgia,"Noto Serif CJK TC","Songti TC",serif}.l{font:400 21px Newsreader,Georgia,"Noto Serif CJK TC","Songti TC",serif}.m{font:13px "JetBrains Mono",ui-monospace,Menlo,Consolas,${cjk}}.v{font:12px "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;paint-order:stroke;stroke:${c.paper};stroke-width:4px}.b{font-weight:700}.s{fill:${c.mute}}.i{fill:${c.paper}}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${t.head}"><style>${css}</style><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="${c.paper}" stroke="${c.ink}"/>${out.join('')}</svg>\n`
}
const pair = (g, f) => { const a = pct(ours[g][f]), b = pct(other[g][f]); return f === 'all' && g.length === 2 ? [a, b].map(v => +v >= Math.max(a, b) ? `**${v}%**` : `${v}%`) : [`${a}%`, `${b}%`] }
const table = (t, groups) => [`| ${t.corner} | ${groups.flatMap(([, n]) => [`${n} peel`, `${n} ${RIVAL}`]).join(' | ')} |`, `|---|${'---:|'.repeat(groups.length * 2)}`, ...Object.entries({ article: t.article, ...t.fields }).map(([f, n]) => `| ${n} | ${groups.flatMap(([g]) => pair(g, f)).join(' | ')} |`)].join('\n')
for (const [lang, t] of Object.entries(T)) {
  for (const mode of ['light', 'dark']) writeFileSync(at(`assets/benchmark-${lang}-${mode}.svg`), chart(t, INK[mode]))
  const block = `<!-- benchmarks: written by scripts/charts.mjs -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/benchmark-${lang}-dark.svg">
  <img src="assets/benchmark-${lang}-light.svg" alt="${t.head}: peel ${latest.version}, ${RIVAL}">
</picture>

${table(t, [['zh', t.zh], ['en', t.en]])}

<details><summary>${t.more}</summary>

${table(t, Object.entries(t.groups))}

</details>
<!-- /benchmarks -->`
  const old = readFileSync(at(t.file), 'utf8'), next = old.replace(/<!-- benchmarks:[\s\S]*?<!-- \/benchmarks -->/, () => block)
  if (!old.includes('<!-- /benchmarks -->')) throw new Error(`${t.file} has no place for the benchmarks`)
  writeFileSync(at(t.file), next)
}
