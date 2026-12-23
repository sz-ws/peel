export interface Article {
  /** 是否為文章，等同 confidence > 0.5 */
  isArticle: boolean
  /** 是文章的分數，0 到 1，未經校準 */
  confidence: number
  title: string | null
  /** 依頁面出現順序排列；找不到時為空陣列 */
  authors: string[]
  /** 發布日期，YYYY-MM-DD */
  publishedAt: string | null
  /** 正文純文字，段落以換行分隔；找不到時為空字串 */
  bodyText: string
  /** 正文所在的區塊編號，供除錯用 */
  blocks: number[]
}

export interface Options {
  /** 網頁網址，用來輔助判斷日期與是否為文章，不會連線 */
  url?: string
}

/** 從 HTML 擷取文章。同步執行，不連網；空字串或殘缺的 HTML 不會丟出錯誤。 */
export declare function peel(html: string, options?: Options): Article
