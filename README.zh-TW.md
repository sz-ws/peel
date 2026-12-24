<div align="center">

<img src="assets/peel-logo.png" width="112" alt="">

# peel

**從文章網頁的 HTML 取出標題、作者、日期與正文。** 支援中文與英文。

一個 JavaScript 檔案，裡面有一個小模型。可以在 Node、瀏覽器與 Cloudflare Workers 執行，不會把內容傳出去。

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-d9693f?style=flat-square)](LICENSE)
[![924 KB gzipped](https://img.shields.io/badge/gzip-924%20KB-2f2d2d?style=flat-square)](#取捨)
[![No dependencies](https://img.shields.io/badge/dependencies-0-8a979b?style=flat-square)](package.json)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?style=flat-square&logo=cloudflare&logoColor=white)](#在-cloudflare-workers-使用)
[![From pond](https://img.shields.io/badge/from-pond.sz.ws-3e4546?style=flat-square)](https://pond.sz.ws)

[English](README.md) · [繁體中文](README.zh-TW.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sz-ws/peel)

</div>

> [!IMPORTANT]
> 以這個用途來說，peel 很大：gzip 後 924 KB，約為 [webxtract](https://github.com/taehnkim/webxtract) 的十倍，速度也慢三到六倍。最在意大小或速度的話，請用 webxtract。詳見[取捨](#取捨)。

## 目前進度

| 狀態 | 內容 |
|---|---|
| **表現良好** | 新聞與部落格文章的標題、日期與正文，繁體中文、簡體中文與英文 |
| **需要複核** | 作者：中文約四分之一、英文約六分之一的文章不完全正確 |
| **不支援** | 其他語言、首頁、列表、論壇、商品頁、PDF |

## 開始使用

```sh
git clone https://github.com/sz-ws/peel
```

```js
import { peel } from './dist/peel.js'

const url = 'https://example.com/life/20260814/ice'
const article = peel(await (await fetch(url)).text(), { url })
// { isArticle, confidence, title, authors, publishedAt, bodyText, blocks }
```

內容由 JavaScript 產生的網頁須先渲染，下面的 Worker 可以代勞。

## 在 Cloudflare Workers 使用

這個 repo 也是可以部署到自己帳號的閱讀服務。在任何網址前面加上它的位址：

```
https://peel-reader.<你的帳號>.workers.dev/https://example.com/article
```

按最上面的按鈕，或執行：

```sh
cd peel && npm install
npx wrangler secret put KEY       # 你的 Worker 的密碼
npx wrangler deploy
```

`wrangler.jsonc` 裡的 `PLAN` 決定怎麼讀。用按鈕部署的話，請到它在你 GitHub 或 GitLab 帳號建立的那份副本裡修改。

| `PLAN` | peel 在哪裡執行 | 適合 |
|---|---|---|
| `free`（預設） | 你的瀏覽器。Worker 把網頁加上 peel 後轉給你 | 用瀏覽器看 |
| `paid` | Worker 裡，先由 [Kitesurf](https://developers.cloudflare.com/browser-run/kitesurf/) 打開網頁 | `curl`、程式與 agent 也能用 |

- **`free`** 用得下免費方案的 10 毫秒 CPU，因為 Worker 自己不讀網頁。瀏覽器只會問一次 `KEY`。
- **`paid`** 需要 Workers Paid。預設回傳 Markdown，加上 `accept: application/json` 則回傳 JSON：

  ```sh
  curl -H 'authorization: Bearer <KEY>' https://peel-reader.<你的帳號>.workers.dev/https://example.com/article
  ```

- **靠 JavaScript 產生內容的網頁**兩種都能讀。`free` 會先讓網站自己的程式在你的瀏覽器裡執行，並與你的 Worker 和金鑰隔開；會檢查自己網址的網站仍可能讀不到內容。`paid` 則由 Kitesurf 執行。
- **Kitesurf** 是 Cloudflare 的輕量瀏覽器，目前為測試版，限額內免費。`BROWSER_ENGINE` 可以改成 `chromium`（依 Browser Run 時數計費）或 `off`。
- **設定 `KEY` 之前，任何人都不能用。** 把 `OPEN` 設為 `yes` 則開放給所有人，依 IP 限制次數。

## 成績

與 [webxtract](https://github.com/taehnkim/webxtract) 比較，使用相同網頁與計分方式。

### 175 篇新文章

來自 174 個網站，都在 2026 年 12 月發布，也都不是 peel 的訓練網站。設計 6.2 時沒有參考過這份考題。

| 欄位 | 中文 peel v6.2 | 中文 webxtract 0.0.6 | 英文 peel v6.2 | 英文 webxtract 0.0.6 |
|---|---:|---:|---:|---:|
| 是否為文章 | 96.3% | 90.1% | 98.9% | 97.9% |
| 標題 | 97.5% | 96.2% | 98.9% | 100.0% |
| 日期 | 97.4% | 96.2% | 100.0% | 97.8% |
| 作者 | 80.3% | 68.4% | 87.9% | 83.5% |
| 正文 | 98.7% | 90.8% | **94.6%** | 87.0% |
| 四欄全對 | **76.7%** | 58.9% | **83.9%** | 69.0% |

- **粗體**代表差距不太可能是運氣（只看兩者結果不同的網頁，做精確符號檢定，p 小於 0.05）。其餘各列，憑中文 81 頁、英文 94 頁還分不出高下。
- 這是 webxtract 整體較準的 Markdown 模式。預設的純文字模式，四欄全對為中文 53.4%、英文 69.0%。
- peel v6.1 的四欄全對為中文 69.9%、英文 81.6%。v6.2 多出來的部分仍可能是誤差。
- 答案由 Claude Sonnet 標註兩次，兩次一致才計分，沒有人工確認。逐頁結果見 [fresh-2026-12-24.json](benchmarks/fresh-2026-12-24.json)。

### 大型評測

共 1,391 頁。開發 peel 時看過幾次這份成績，所以上面的新文章比較公平。這裡的 webxtract 同樣是 Markdown 模式。

<!-- benchmarks: written by scripts/charts.mjs -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/benchmark-zh-dark.svg">
  <img src="assets/benchmark-zh-light.svg" alt="文章擷取正確率: peel v6.2, webxtract 0.0.6">
</picture>

| 欄位 | 中文 peel | 中文 webxtract 0.0.6 | 英文 peel | 英文 webxtract 0.0.6 |
|---|---:|---:|---:|---:|
| 是否為文章 | 95.7% | 86.5% | 96.9% | 94.0% |
| 標題 | 98.2% | 96.2% | 98.9% | 95.8% |
| 日期 | 98.3% | 93.6% | 97.8% | 96.4% |
| 作者 | 74.8% | 64.8% | 82.8% | 74.2% |
| 正文 | 94.6% | 78.3% | 93.4% | 89.4% |
| 四欄全對 | **69.7%** | 48.5% | **74.2%** | 60.8% |

<details><summary>媒體與部落格</summary>

| 欄位 | 中文媒體 peel | 中文媒體 webxtract 0.0.6 | 中文部落格 peel | 中文部落格 webxtract 0.0.6 | 英文媒體 peel | 英文媒體 webxtract 0.0.6 | 英文部落格 peel | 英文部落格 webxtract 0.0.6 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 是否為文章 | 94.2% | 78.7% | 97.2% | 93.9% | 96.3% | 92.9% | 97.7% | 95.4% |
| 標題 | 98.6% | 96.5% | 97.9% | 95.9% | 98.6% | 96.8% | 99.4% | 94.3% |
| 日期 | 99.5% | 93.9% | 97.2% | 93.3% | 97.2% | 96.2% | 98.7% | 96.6% |
| 作者 | 77.2% | 55.3% | 72.5% | 73.2% | 88.4% | 86.0% | 74.6% | 57.0% |
| 正文 | 90.0% | 63.9% | 98.6% | 90.7% | 92.0% | 83.0% | 95.3% | 98.0% |
| 四欄全對 | 70.5% | 36.7% | 69.0% | 58.5% | 76.3% | 68.9% | 71.0% | 48.4% |

</details>
<!-- /benchmarks -->

- **webxtract 0.0.6 相當或較準的項目**：英文部落格的正文（多對 4 頁），以及中文部落格的作者。
- **答案**由 Claude Haiku 5.5 標註兩次，兩次一致才計分，沒有人工確認。
- **考題中的 4 個網站**在修正 v6.1 時參考過。排除其中三個英文站後，英文標題為 99.2%。

更多細節見[模型卡](MODEL_CARD.zh-TW.md)與[歷次成績](BENCHMARKS.md)。

## 取捨

| 項目 | peel | webxtract 0.0.6 | webxtract 0.0.3 |
|---|---:|---:|---:|
| 下載大小（gzip） | 924 KB | **91 KB** | 95 KB |
| 解壓後 | 1,358 KB | 229 KB | **204 KB** |
| 讀一頁，Apple M3 Pro | 11 毫秒 | **2 毫秒**（Markdown 3 毫秒） | 6 毫秒 |
| 讀一頁，Intel N100 | 26 毫秒 | **5 毫秒**（Markdown 8 毫秒） | 14 毫秒 |
| 四欄全對，中文，新考題 | **76.7%** | 58.9% | 49.3% |
| 四欄全對，英文，新考題 | **83.9%** | 69.0% | 67.8% |

大小為 peel 6.2.0 與 npm 上的 webxtract。時間為中位數，N100 的數字來自 175 頁新考題。

**容量用在哪裡**：解壓後超過一半是用來找人名的小型神經網路。v6.2 讓它多看每個字旁邊的字，所以變大了；同時每個字只讀一次，不再重讀十三次，所以比 v6.1 快一倍以上。較早的 v4.1 只有 71 KB，在大型評測的四欄全對就已經有中文 67.1%、英文 68.8%，但它少不了一份人工整理的 `words.json`。那份詞表很小，問題在於非有它不可，所以 v6 完全拿掉，所有線索都由訓練取得。這是刻意的選擇，多出來的容量大多是它的代價；英文作者與日期也在過程中變準了。

**該選哪一個**
- **webxtract**：要讓使用者下載的網頁、或 CPU 限制很緊。
- **peel**：讀中文、讀部落格，或在不在意 1 MB 的伺服器上執行。

## 運作方式

- **掃過一次 HTML**，把網頁切成文字區塊。
- **決策樹**判斷哪些區塊屬於正文、哪一天是發布日期，以及這一頁是不是文章。
- **小型神經網路**找出人名，再由決策樹從中選出作者。
- **標題**依中繼資料與標題標籤，以規則決定。

它不是語言模型，不會生成或改寫任何文字。

## 常見問題

**會把網頁傳出去嗎？** `dist/peel.js` 完全不連網。網頁由你自己的 Worker 向網站抓取，`paid` 則由 Cloudflare 的瀏覽器打開，沒有其他人經手。

**可以在瀏覽器裡跑嗎？** 可以，匯入一個檔案就好，但訪客第一次要下載完整的 924 KB。

**免費的 Workers 方案能用嗎？** 可以，把 `PLAN` 設為 `free`：讀一頁需要的 CPU 超過 Worker 的 10 毫秒，所以模型改在你的瀏覽器裡執行。

**有附訓練資料嗎？** 沒有。網頁屬於各網站，所以不公開。數量與標註方式寫在[模型卡](MODEL_CARD.zh-TW.md)。

## 已知問題

- 攝影者與相關報導的記者有時會被列為作者。
- 民國年的發布日期與更新日期並列時，可能選到更新日期。
- 不是文章的網頁常被當成文章：測試中正確排除中文 49／59 頁、英文 21／31 頁。
- 寫得像內文的業配可能混入正文，英文較明顯。
- `confidence` 未經校準，0.9 不代表九成正確。

## 致謝

peel 受到 Tae Kim 的 [webxtract](https://github.com/taehnkim/webxtract)（MIT）啟發：它證明了小模型不靠瀏覽器與大型語言模型，也能從原始 HTML 讀出文章。peel 的程式碼與模型為自行製作。

## 授權

[Apache 2.0](LICENSE)，包含模型。任何用途都可以，包括商用。轉散布時（不論有沒有修改），請保留授權條款與 [NOTICE](NOTICE)，並註明改過哪些檔案。`assets/fonts` 的兩套字體採用 SIL Open Font License。
