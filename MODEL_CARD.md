<img src="assets/peel-logo.png" width="96" alt="peel">

# peel v6 model card

[English](MODEL_CARD.md) · [繁體中文](MODEL_CARD.zh-TW.md)

Takes the title, authors, publication date and text from the HTML of an article page, and says whether the page is an article.

| Item | Details |
|---|---|
| Version | v6.1 (package 6.1.0), 2026-12-23 |
| Languages | Chinese (Traditional and Simplified) and English, detected by itself |
| Input | A string of HTML, with the address if you have it |
| Output | Title, authors, date, text, whether it is an article, and a score |
| Type | Decision trees, hashed score tables and a small neural network. Not a large language model |
| Size | 905 KB, 593 KB gzipped |
| Runs on | Plain JavaScript, no network, no GPU. Tried in Node 26, Bun, Deno and Chromium |
| Speed | Median 30 ms a page, 95% of pages within 63 ms (Apple M3 Pro, Node 26) |
| License | Apache-2.0 |

## Scores

The test has 1,391 pages from 437 sites, none of them used in training. webxtract 0.0.3 is the open source tool we compare with, on the same pages with the same scoring.

| Field | Chinese peel | Chinese webxtract | English peel | English webxtract |
|---|---:|---:|---:|---:|
| Is it an article? | **95.7%** | 94.3% | **96.9%** | 94.5% |
| Title | **98.2%** | 97.2% | **98.9%** | 93.9% |
| Date | **98.3%** | 89.7% | **98.1%** | 95.0% |
| Authors | **73.9%** | 58.4% | **82.8%** | 78.8% |
| Text | **94.6%** | 86.2% | **93.4%** | 89.7% |
| Title, date, authors and text all right | **68.6%** | 43.9% | **74.5%** | 67.2% |

webxtract is faster: its median is 6 ms a page.

Against webxtract 0.0.6, released on 2026-12-23, both read 175 new articles. All four right: Chinese, peel 69.9% and webxtract 58.9%; English, peel 81.6% and webxtract 69.0%, in its better mode, Markdown. See [BENCHMARKS.md](BENCHMARKS.md).

### News and blogs

| peel | Title | Date | Authors | Text | All right |
|---|---:|---:|---:|---:|---:|
| Chinese news | 98.6% | 99.7% | 78.8% | 90.0% | 72.7% |
| Chinese blogs | 97.9% | 97.0% | 69.4% | 98.6% | 65.1% |
| English news | 98.6% | 97.6% | 88.9% | 92.0% | 76.8% |
| English blogs | 99.4% | 98.7% | 73.9% | 95.3% | 71.0% |

On the authors of English news, webxtract gets 90.8%, more than peel.

### Ads and related stories inside the text

We put sign-up prompts, related stories and sponsored paragraphs into the middle of test articles, and counted how many were wrongly kept. Lower is better.

| Language | All inserted paragraphs | Sponsored ones |
|---|---:|---:|
| Chinese | 5.0% | 9.1% |
| English | 10.1% | 38.5% |

### How it is scored

- **Title:** punctuation and case are ignored. A little extra text, such as the site's name, still counts as right.
- **Date:** same year, month and day.
- **Authors:** the whole set of names must match exactly. When an article is signed only by the publication, an empty answer and the publication's name both count.
- **Text:** the overlap with the answer (F1) must reach 0.9.
- **Answers:** labeled twice by Claude Haiku 5.5 and scored only where both agree. No person checked them. The number of questions therefore differs by field, from 314 to 963.
- **An exception in v6.1:** four of the test sites were looked at while fixing the title rules. Without the three English ones, the English title score is 99.2% (98.4% for v6).

The scores of every version are in [BENCHMARKS.md](BENCHMARKS.md) (in Chinese).

## What it is for

**Good for**
- Collecting news, blog posts and announcements in bulk
- Reading modes
- Cleaning articles before they go to a large language model

**Not good for**
- Home pages, lists, forums and shop pages
- PDFs, and text inside images
- Languages other than Chinese and English, which were neither trained on nor tested
- Uses where an author or a date must be right and nobody checks

Pages built by JavaScript need to be rendered to HTML first.

## Limits

- **Authors** are the weakest field: about one Chinese article in four and one English article in six is not fully right. Photographers, and reporters of related stories, are sometimes included.
- **Dates:** when a publication date in the Republic of China calendar stands beside an update date, the update date may be picked.
- **Pages that are not articles** are easily taken for one. In the test, 49 of 59 Chinese and 21 of 31 English ones were turned away.
- **Sponsored text** written like the article gets into the text, most of all in English.
- **Scores:** `confidence` is not calibrated. 0.9 does not mean right nine times in ten.
- **Very long pages:** only the first 5,000 blocks of text are read. The most in any page we collected was 4,116.
- **The test is on the easy side:** where the two labels disagree the question is dropped, so real pages may be harder.

## Training data

| Language | All fields | Authors only | Test |
|---|---:|---:|---:|
| Chinese | 3,146 pages, 951 sites | 2,277 pages, 721 sites | 973 pages, 300 sites |
| English | 1,283 pages, 338 sites | 3,681 pages, 1,856 sites | 418 pages, 110 sites |

- **Source:** public news sites and blogs.
- **Split:** all pages of a site are on one side only, training or test. Blogs that share a domain are told apart by subdomain.
- **Labels:** Claude Haiku 5.5, for about 10.40 US dollars. 161 pages whose two labels contradicted each other, with no way to settle it, were left out of the authors' training.
- **Practice with inserts:** 13,412 copies of articles, with real sign-up prompts, real related stories and sponsored paragraphs written by hand put into the text.
- **Practice with dates:** 3,988 pages with the publication date beside other dates, some with only the update date left.
- **Copyright:** the pages belong to their sites. They were used for training on our own machine and are not distributed with the package.

The authors field handles names that were published as bylines. Pages are processed on the device that runs peel and are not sent anywhere.

## How it works

1. **Blocks:** one pass over the HTML cuts it into blocks of text.
2. **Text:** each block gets 39 features and four score tables, judged by two layers of decision trees. The second layer sees the first one's results for the blocks around it.
3. **Title:** rules over the metadata, JSON-LD, `<h1>` and the text of the page.
4. **Date:** every day on the page is listed, and decision trees pick the publication date.
5. **Authors:** a neural network and layout rules find possible names, and two layers of decision trees choose among them.
6. **Is it an article?** Decision trees look at 15 features of the whole page.

| Part | Bytes |
|---|---:|
| Neural network that finds names | 418,341 |
| Score tables and trees for authors | 108,688 |
| Score tables for text | 75,812 |
| Trees for text | 38,307 |
| Score tables and trees for dates | 26,522 |
| Trees for "is it an article?" | 2,002 |

### No word lists

Clues such as "reporter", "published" or "subscribe" were learned in training and are stored as numbers in the model. Only three kinds of text are written into the code: standard HTML names (such as `og:title`), date formats (including the Republic of China calendar), and punctuation and separators.

## What changed from v5

v6 removed 60 groups of words chosen by hand, and retrained text, dates and authors. The ranges are 95% intervals, resampled by site.

| Field | Chinese | English |
|---|---:|---:|
| Authors | −2.9 (−6.1 to +0.4) | +4.6 (+0.3 to +9.0) |
| All four right | −2.4 (−6.3 to +1.5) | +3.2 (−0.3 to +6.6) |

In percentage points. The test was run once, after v6 was final. The test scores were looked at twice while v5 was being made, and v6 keeps part of v5's design, so its scores may be slightly optimistic.
