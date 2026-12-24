<img src="assets/peel-logo.png" width="96" alt="peel">

# peel v6 model card

[English](MODEL_CARD.md) · [繁體中文](MODEL_CARD.zh-TW.md)

Takes the title, authors, publication date and text from the HTML of an article page, and says whether the page is an article.

| Item | Details |
|---|---|
| Version | v6.2 (package 6.2.0), 2026-12-24 |
| Languages | Chinese (Traditional and Simplified) and English, detected by itself |
| Input | A string of HTML, with the address if you have it |
| Output | Title, authors, date, text, whether it is an article, and a score |
| Type | Decision trees, hashed score tables and a small neural network. Not a large language model |
| Size | 1,358 KB, 924 KB gzipped |
| Runs on | Plain JavaScript, no network, no GPU. Tried in Node 26, Bun, Deno and Chromium |
| Speed | Median 11 ms a page, 95% of pages within 21 ms (Apple M3 Pro, Node 26, the faster of two readings of each page) |
| License | Apache-2.0 |

## Scores

The test has 1,391 pages from 437 sites, none of them used in training. webxtract 0.0.6 is the open source tool we compare with, on the same pages with the same scoring.

| Field | Chinese peel | Chinese webxtract | English peel | English webxtract |
|---|---:|---:|---:|---:|
| Is it an article? | 95.7% | 86.5% | 96.9% | 94.0% |
| Title | 98.2% | 96.2% | 98.9% | 95.8% |
| Date | 98.3% | 93.6% | 97.8% | 96.4% |
| Authors | 74.8% | 64.8% | 82.8% | 74.2% |
| Text | 94.6% | 78.3% | 93.4% | 89.4% |
| Title, date, authors and text all right | **69.7%** | 48.5% | **74.2%** | 60.8% |

By default webxtract gives no title or text for a page it takes for something other than an article. The table asks it for Markdown as well, which turns that off and is the fairer comparison. In its default mode it gets all four right on 45.6% of the Chinese and 61.5% of the English pages.

webxtract is faster: its median is 2 to 3 ms a page.

There is also a set of 175 articles published that month, which played no part in making v6.2, with answers by Claude Sonnet. All four right: Chinese, peel 76.7% and webxtract 58.9%; English, peel 83.9% and webxtract 69.0%. v6.1 got 69.9% and 81.6% there, and its distance from v6.2 may still be chance. See [BENCHMARKS.md](BENCHMARKS.md).

### News and blogs

| peel | Title | Date | Authors | Text | All right |
|---|---:|---:|---:|---:|---:|
| Chinese news | 98.6% | 99.5% | 77.2% | 90.0% | 70.5% |
| Chinese blogs | 97.9% | 97.2% | 72.5% | 98.6% | 69.0% |
| English news | 98.6% | 97.2% | 88.4% | 92.0% | 76.3% |
| English blogs | 99.4% | 98.7% | 74.6% | 95.3% | 71.0% |

webxtract is ahead on the text of English blogs: 98.0%, four pages more. On the authors of Chinese blogs the two are level; webxtract gets 73.2%.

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
5. **Authors:** a neural network and layout rules find possible names, and two layers of decision trees choose among them. Each name has 73 clues, including what the meta tags and JSON-LD say about it, whether it is really the name of the site, and whether it appears in the text or in a footer or sidebar.
6. **Is it an article?** Decision trees look at 15 features of the whole page.

| Part | Bytes |
|---|---:|
| Neural network that finds names | 764,409 |
| Score tables and trees for authors | 108,798 |
| Score tables for text | 75,812 |
| Trees for text | 38,307 |
| Score tables and trees for dates | 26,586 |
| Trees for "is it an article?" | 2,002 |

### No word lists

Clues such as "reporter", "published" or "subscribe" were learned in training and are stored as numbers in the model. Only three kinds of text are written into the code: standard HTML names (such as `og:title`), date formats (including the Republic of China calendar), and punctuation and separators.

## What changed from v6.1

The authors and the speed. Text, titles and "is it an article?" are those of v6.1 and score the same. The ranges are 95% intervals, resampled by site.

| Field | Chinese | English |
|---|---:|---:|
| Authors | +0.9 (−1.6 to +3.4) | 0.0 (−2.3 to +2.5) |
| All four right | +1.1 (−1.7 to +3.8) | −0.3 (−2.5 to +1.6) |

In percentage points, on the 1,391 pages.

- **Authors:** within the error overall. Chinese blogs, the weak spot this version was meant to fix, moved by +3.1 (−0.2 to +6.6), and all four right there by +4.0 (+0.5 to +7.6).
- **Speed:** the median page went from 28 to 11 ms. The network that finds names used to work through the thirteen words around every position again; now it reads each word once.
- **Size:** from 593 to 924 KB gzipped. The network also looks at the word before, the two words before and the word after, and remembers about 24,000 clues.

The design was chosen by cross-validation on the training sites. The test scores were looked at four times while v6.2 was being made.

## What changed from v5

v6 removed 60 groups of words chosen by hand, and retrained text, dates and authors. The ranges are 95% intervals, resampled by site.

| Field | Chinese | English |
|---|---:|---:|
| Authors | −2.9 (−6.1 to +0.4) | +4.6 (+0.3 to +9.0) |
| All four right | −2.4 (−6.3 to +1.5) | +3.2 (−0.3 to +6.6) |

In percentage points. The test was run once, after v6 was final. The test scores were looked at twice while v5 was being made, and v6 keeps part of v5's design, so its scores may be slightly optimistic.
