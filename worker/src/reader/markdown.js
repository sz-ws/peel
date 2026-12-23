// Article -> Markdown, using the tag of each body block for headings, lists and quotes.
import { parse } from '../../../dist/parse.js'

// Text that looks like a tag stays text when the Markdown is shown as HTML.
const plain = s => s.replace(/<(?=[a-z/!?])/gi, '\\<')
const line = b => plain(shape(b))
function shape(b) {
  const level = /^h([1-6])$/.exec(b.tag)?.[1]
  if (level) return `${'#'.repeat(Math.max(2, +level))} ${b.t}`
  if (b.up.includes('blockquote')) return b.lines.replace(/^/gm, '> ')
  if (b.tag === 'li') return `- ${b.lines.replace(/\n/g, '\n  ')}`
  return b.lines.replace(/\n/g, '\n\n')
}
const kind = b => b.tag === 'li' ? 'list' : b.up.includes('blockquote') ? 'quote' : 'text'

export function toMarkdown(html, ids) {
  const { blocks } = parse(html)
  return ids.map(i => blocks[i]).filter(Boolean)
    .reduce((out, b, i, all) => out + (i ? (kind(b) === 'list' && kind(all[i - 1]) === 'list' ? '\n' : '\n\n') : '') + line(b), '')
}
