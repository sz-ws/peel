// Bring a finished build over from the private peel repo: node scripts/sync.mjs ../peel
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
const from = path.resolve(process.argv[2] ?? '../peel'), to = path.resolve(import.meta.dirname, '..'), at = (...p) => path.join(to, ...p)
const { build } = createRequire(path.join(from, 'package.json'))('esbuild')
for (const f of ['dist/peel.js', 'dist/peel.d.ts', 'BENCHMARKS.md', 'benchmarks/history.json', 'benchmarks/fresh-2026-12-24.json', 'assets/peel-logo.png']) { mkdirSync(path.dirname(at(f)), { recursive: true }); cpSync(path.join(from, f), at(f)) }
// The Markdown writer needs the page splitter, which is not exported by dist/peel.js.
await build({ entryPoints: [path.join(from, 'src/parse.js')], bundle: true, minify: true, format: 'esm', target: 'es2023', charset: 'utf8', outfile: at('dist/parse.js') })
rmSync(at('worker/src/reader'), { recursive: true, force: true }); mkdirSync(at('worker/src/reader'), { recursive: true })
for (const f of ['index.js', 'guard.js', 'page.js', 'markdown.js', 'problem.js']) writeFileSync(at('worker/src/reader', f), readFileSync(path.join(from, 'reader/src', f), 'utf8').replace("'../../dist/peel.js'", "'../../../dist/peel.js'").replace("'../../src/parse.js'", "'../../../dist/parse.js'"))
// What the free plan adds to a page, served beside dist/peel.js.
await build({ entryPoints: [at('worker/page/inject.js')], bundle: true, minify: true, format: 'esm', target: 'es2023', charset: 'utf8', external: ['/peel.js'], outfile: at('dist/inject.js') })
for (const f of ['reader.css', '_headers']) cpSync(at('worker/page', f), at('dist', f))
// The training guide stays private, so the card must not point at it.
const zh = readFileSync(path.join(from, 'MODEL_CARD.md'), 'utf8').replace(/\n## 重現\n[\s\S]*?(?=\n## |$)/, '').replace(/\n+$/, '\n').replace('| 授權 | 尚未決定，未公開發行 |', '| 授權 | Apache-2.0 |')
  .replace(/^(# .*\n)/m, '$1\n[English](MODEL_CARD.md) · [繁體中文](MODEL_CARD.zh-TW.md)\n').replace('\n| | |\n', '\n| 項目 | 內容 |\n').replace(/^\| \| /gm, '| 項目 | ') // GitHub draws an empty heading as an empty row
writeFileSync(at('MODEL_CARD.zh-TW.md'), zh)
// The English card is written by hand.
if (!readFileSync(at('MODEL_CARD.md'), 'utf8').includes(zh.match(/\| 版本 \| (v[\d.]+)/)[1] + ' (')) console.warn('MODEL_CARD.md still describes an older version: update it by hand')
writeFileSync(at('BENCHMARKS.md'), readFileSync(at('BENCHMARKS.md'), 'utf8').replace('由 `test/record.mjs` 從 [benchmarks/history.json](benchmarks/history.json) 產生，請不要手改。每次重訓後加一列。', '原始數字在 [benchmarks/history.json](benchmarks/history.json)。').replace(/^\|  \| /gm, '| 版本 | '))
const { version } = JSON.parse(readFileSync(path.join(from, 'package.json'))), pkg = JSON.parse(readFileSync(at('package.json'))); pkg.version = version; writeFileSync(at('package.json'), JSON.stringify(pkg, null, 2) + '\n')
await import('./charts.mjs')
console.log('peel', version)
