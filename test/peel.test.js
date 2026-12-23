import test from 'node:test'; import assert from 'node:assert/strict'; import { peel } from '../dist/peel.js'
const P = '早上六點，鐵門拉起一半，老闆先把昨晚泡好的紅豆倒進銅鍋，慢慢攪到冒泡為止。'
export const PAGE = `<html><head><title>港邊的冰店撐過第四十個夏天</title><meta property="article:published_time" content="2026-08-14T08:00:00+08:00"></head><body><nav><a href="/">首頁</a></nav><article><h1>港邊的冰店撐過第四十個夏天</h1><p>文／林佳穎</p>${`<p>${P}</p>`.repeat(9)}</article></body></html>`
test('reads an article', () => { const a = peel(PAGE, { url: 'https://example.com/a' }); assert.equal(a.isArticle, true); assert.equal(a.title, '港邊的冰店撐過第四十個夏天'); assert.equal(a.publishedAt, '2026-08-14'); assert.deepEqual(a.authors, ['林佳穎']); assert.ok(a.bodyText.includes(P)) })
test('empty and broken pages do not throw', () => { for (const h of ['', '<', '<p', '\0']) assert.equal(peel(h).isArticle, false) })
