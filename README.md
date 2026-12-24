<div align="center">

<img src="assets/peel-logo.png" width="112" alt="">

# peel

**The title, authors, date and text of an article, from its HTML.** In Chinese and English.

One JavaScript file with a small model inside. It runs in Node, browsers and Cloudflare Workers, and sends nothing anywhere.

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-d9693f?style=flat-square)](LICENSE)
[![924 KB gzipped](https://img.shields.io/badge/gzip-924%20KB-2f2d2d?style=flat-square)](#the-trade-off)
[![No dependencies](https://img.shields.io/badge/dependencies-0-8a979b?style=flat-square)](package.json)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?style=flat-square&logo=cloudflare&logoColor=white)](#on-cloudflare-workers)
[![From pond](https://img.shields.io/badge/from-pond.sz.ws-3e4546?style=flat-square)](https://pond.sz.ws)

[English](README.md) · [繁體中文](README.zh-TW.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sz-ws/peel)

</div>

> [!IMPORTANT]
> peel is big for what it does: 924 KB gzipped, about ten times the size of [webxtract](https://github.com/taehnkim/webxtract), and three to six times slower. If size or speed matters most to you, use webxtract. See [the trade-off](#the-trade-off).

## Status

| State | What |
|---|---|
| **Works well** | Titles, dates and text of news and blog articles, in Traditional and Simplified Chinese and in English |
| **Check the result** | Authors: about one Chinese article in four and one English article in six are not fully right |
| **Not supported** | Other languages, home pages, lists, forums, shops, PDFs |

## Quick start

```sh
git clone https://github.com/sz-ws/peel
```

```js
import { peel } from './dist/peel.js'

const url = 'https://example.com/life/20260814/ice'
const article = peel(await (await fetch(url)).text(), { url })
// { isArticle, confidence, title, authors, publishedAt, bodyText, blocks }
```

Pages that build themselves with JavaScript have to be rendered first. The Worker below can do that.

## On Cloudflare Workers

This repository is also a reader for your own account. Put its address in front of any page:

```
https://peel-reader.<you>.workers.dev/https://example.com/article
```

Use the button at the top, or:

```sh
cd peel && npm install
npx wrangler secret put KEY       # the password for your Worker
npx wrangler deploy
```

`PLAN` in `wrangler.jsonc` says how it reads. If you used the button, change it in the copy it made in your GitHub or GitLab account.

| `PLAN` | Where peel runs | Works with |
|---|---|---|
| `free` (default) | In your browser. The Worker passes the page on with peel added to it | A browser |
| `paid` | In the Worker, after [Kitesurf](https://developers.cloudflare.com/browser-run/kitesurf/) has opened the page | `curl`, scripts and agents too |

- **`free`** fits the 10 ms of CPU a free Worker gets, because the Worker never reads the page itself. Your browser asks for `KEY` once.
- **`paid`** needs Workers Paid. It answers in Markdown, or in JSON with `accept: application/json`:

  ```sh
  curl -H 'authorization: Bearer <KEY>' https://peel-reader.<you>.workers.dev/https://example.com/article
  ```

- **Pages that build themselves with JavaScript** work on both. On `free` the site's own scripts run in your browser first, cut off from your Worker and its key; sites that check their own address may still come out empty. On `paid` Kitesurf runs them.
- **Kitesurf** is Cloudflare's light browser, in beta and free within limits for now. `BROWSER_ENGINE` can be `chromium` instead, which is billed as Browser Run hours, or `off`.
- **Nobody gets in until `KEY` is set.** `OPEN` set to `yes` lets anyone in, with limits per IP address.

## Benchmarks

Against [webxtract](https://github.com/taehnkim/webxtract), on the same pages with the same scoring.

### 175 new articles

From 174 sites, all published in December 2026, none from a site peel was trained on. They played no part in making 6.2.

| Field | Chinese peel v6.2 | Chinese webxtract 0.0.6 | English peel v6.2 | English webxtract 0.0.6 |
|---|---:|---:|---:|---:|
| Is it an article? | 96.3% | 90.1% | 98.9% | 97.9% |
| Title | 97.5% | 96.2% | 98.9% | 100.0% |
| Date | 97.4% | 96.2% | 100.0% | 97.8% |
| Authors | 80.3% | 68.4% | 87.9% | 83.5% |
| Text | 98.7% | 90.8% | **94.6%** | 87.0% |
| All four right | **76.7%** | 58.9% | **83.9%** | 69.0% |

- **Bold** marks a gap that is unlikely to be chance (exact sign test on the pages where the two differ, p below 0.05). On the other rows the two cannot be told apart with 81 Chinese and 94 English pages.
- These are webxtract's scores in Markdown mode, the better of its two overall. In plain text, its default, it gets all four right on 53.4% of the Chinese and 69.0% of the English pages.
- peel v6.1 got all four right on 69.9% (Chinese) and 81.6% (English). The step to v6.2 may still be chance.
- The answers were labeled twice by Claude Sonnet and scored only where both agreed. No person checked them. Page by page: [fresh-2026-12-24.json](benchmarks/fresh-2026-12-24.json).

### The larger test

1,391 pages. It was looked at several times while peel was being made, so the new articles above are the fairer test. webxtract is in Markdown mode here too.

<!-- benchmarks: written by scripts/charts.mjs -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/benchmark-en-dark.svg">
  <img src="assets/benchmark-en-light.svg" alt="Articles read correctly: peel v6.2, webxtract 0.0.6">
</picture>

| Field | Chinese peel | Chinese webxtract 0.0.6 | English peel | English webxtract 0.0.6 |
|---|---:|---:|---:|---:|
| Is it an article? | 95.7% | 86.5% | 96.9% | 94.0% |
| Title | 98.2% | 96.2% | 98.9% | 95.8% |
| Date | 98.3% | 93.6% | 97.8% | 96.4% |
| Authors | 74.8% | 64.8% | 82.8% | 74.2% |
| Text | 94.6% | 78.3% | 93.4% | 89.4% |
| All four right | **69.7%** | 48.5% | **74.2%** | 60.8% |

<details><summary>News and blogs</summary>

| Field | Chinese news peel | Chinese news webxtract 0.0.6 | Chinese blogs peel | Chinese blogs webxtract 0.0.6 | English news peel | English news webxtract 0.0.6 | English blogs peel | English blogs webxtract 0.0.6 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Is it an article? | 94.2% | 78.7% | 97.2% | 93.9% | 96.3% | 92.9% | 97.7% | 95.4% |
| Title | 98.6% | 96.5% | 97.9% | 95.9% | 98.6% | 96.8% | 99.4% | 94.3% |
| Date | 99.5% | 93.9% | 97.2% | 93.3% | 97.2% | 96.2% | 98.7% | 96.6% |
| Authors | 77.2% | 55.3% | 72.5% | 73.2% | 88.4% | 86.0% | 74.6% | 57.0% |
| Text | 90.0% | 63.9% | 98.6% | 90.7% | 92.0% | 83.0% | 95.3% | 98.0% |
| All four right | 70.5% | 36.7% | 69.0% | 58.5% | 76.3% | 68.9% | 71.0% | 48.4% |

</details>
<!-- /benchmarks -->

- **Where webxtract 0.0.6 is level or ahead:** the text of English blogs (four pages more) and the authors of Chinese blogs.
- **The answers** were labeled twice by Claude Haiku 5.5 and scored only where both agreed. No person checked them.
- **Four of the test sites** were looked at while fixing v6.1. Without the three English ones, the English title score is 99.2%.

More in the [model card](MODEL_CARD.md) and the [scores of every version](BENCHMARKS.md).

## The trade-off

| Measure | peel | webxtract 0.0.6 | webxtract 0.0.3 |
|---|---:|---:|---:|
| Download, gzipped | 924 KB | **91 KB** | 95 KB |
| Unpacked | 1,358 KB | 229 KB | **204 KB** |
| One page, Apple M3 Pro | 11 ms | **2 ms** (Markdown 3 ms) | 6 ms |
| One page, Intel N100 | 26 ms | **5 ms** (Markdown 8 ms) | 14 ms |
| All four right, Chinese, new pages | **76.7%** | 58.9% | 49.3% |
| All four right, English, new pages | **83.9%** | 69.0% | 67.8% |

Sizes are of peel 6.2.0 and webxtract from npm. Times are medians; those on the N100 are from the 175 new pages.

**Where the size goes.** More than half of the unpacked file is one small network that finds people's names. In v6.2 it also sees the words beside each word, which made it larger, and it reads each word once instead of thirteen times, which made peel more than twice as fast as v6.1. An earlier peel, v4.1, was 71 KB and already got all four right on 67.1% (Chinese) and 68.8% (English) of the larger test, but it could not work without a `words.json`, a short list of words written by hand. The list was small. Needing it at all was the problem, so v6 has none: every clue it uses was learned. That is a choice, and it is where most of the extra size comes from. English authors and dates also got better along the way.

**Which one to pick**
- **webxtract** for a page people download, or a tight CPU limit.
- **peel** for Chinese, for blogs, or on a server where a megabyte does not matter.

## How it works

- **One pass over the HTML** cuts the page into blocks of text.
- **Decision trees** say which blocks belong to the article, which day is the publication date, and whether the page is an article at all.
- **A small network** finds people's names, and more trees pick the authors among them.
- **The title** comes from rules over the metadata and the headings.

It is not a language model, and it does not write or change any text.

## FAQ

**Does it send pages anywhere?** `dist/peel.js` never uses the network. Your own Worker fetches the page from its site, and on `paid` Cloudflare's browser opens it. Nobody else is involved.

**Can I run it in a browser?** Yes. It is one file to import, but your visitors download all 924 KB of it, once.

**Can I run it on the free Workers plan?** Yes, with `PLAN` set to `free`: the model then runs in your browser, since one page needs more than the 10 ms of CPU the Worker gets.

**Is the training data here?** No. The pages belong to their sites, so they are not published. The [model card](MODEL_CARD.md) says how many there were and how they were labeled.

## Known issues

- Photographers, and reporters of related stories, are sometimes listed as authors.
- When a publication date in the Republic of China calendar stands beside an update date, the update date may be picked.
- Pages that are not articles are often taken for one: in the test, 49 of 59 Chinese and 21 of 31 English ones were turned away.
- Ads written like the article can end up in the text, more so in English.
- `confidence` is not calibrated: 0.9 does not mean right nine times in ten.

## Thanks

peel was inspired by [webxtract](https://github.com/taehnkim/webxtract) by Tae Kim (MIT), which showed that a small model can read articles from raw HTML without a browser or an LLM. peel's code and model are its own.

## License

[Apache 2.0](LICENSE), the model included. Use it for anything, commercial or not. If you pass it on, changed or unchanged, keep the license and the [NOTICE](NOTICE), and say which files you changed. The two typefaces in `assets/fonts` are under the SIL Open Font License.
