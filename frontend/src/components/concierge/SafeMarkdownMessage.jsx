import { Fragment } from 'react'

function renderInlineMarkdown(text, keyPrefix) {
  const tokens = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let lastIndex = 0
  let match

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index))
    }

    const token = match[0]
    const k = `${keyPrefix}-${match.index}`
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={k} className="font-label text-dark-on-surface">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={k} className="italic">
          {token.slice(1, -1)}
        </em>,
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={k}
          className="font-mono text-[12px] px-1.5 py-0.5 rounded bg-dark-surface-card border border-dark-outline-variant text-dark-accent"
        >
          {token.slice(1, -1)}
        </code>,
      )
    }
    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex))
  }

  return tokens.map((part, idx) =>
    typeof part === 'string' ? <Fragment key={`${keyPrefix}-t-${idx}`}>{part}</Fragment> : part,
  )
}

/**
 * Renders a safe subset of Markdown (paragraphs, bullet/numbered lists, bold,
 * italic, inline code) as React elements without parsing or injecting raw HTML.
 */
export function SafeMarkdownMessage({ content = '' }) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let listItems = []
  let listType = null
  let paragraphLines = []

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return
    blocks.push({ type: 'p', text: paragraphLines.join('\n') })
    paragraphLines = []
  }

  const flushList = () => {
    if (listItems.length === 0) return
    blocks.push({ type: listType, items: listItems })
    listItems = []
    listType = null
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushParagraph()
      flushList()
      continue
    }

    const bulletMatch = /^[-*•]\s+(.+)$/.exec(line)
    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(line)

    if (bulletMatch) {
      flushParagraph()
      if (listType && listType !== 'ul') flushList()
      listType = 'ul'
      listItems.push(bulletMatch[1])
    } else if (orderedMatch) {
      flushParagraph()
      if (listType && listType !== 'ol') flushList()
      listType = 'ol'
      listItems.push(orderedMatch[1])
    } else {
      flushList()
      paragraphLines.push(line)
    }
  }

  flushParagraph()
  flushList()

  if (blocks.length === 0) return null

  return (
    <div className="space-y-2 font-body text-body-sm leading-relaxed break-words">
      {blocks.map((block, bIdx) => {
        if (block.type === 'ul') {
          return (
            <ul key={`b-${bIdx}`} className="list-disc pl-4 space-y-1">
              {block.items.map((item, iIdx) => (
                <li key={`i-${bIdx}-${iIdx}`}>
                  {renderInlineMarkdown(item, `ul-${bIdx}-${iIdx}`)}
                </li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={`b-${bIdx}`} className="list-decimal pl-4 space-y-1">
              {block.items.map((item, iIdx) => (
                <li key={`i-${bIdx}-${iIdx}`}>
                  {renderInlineMarkdown(item, `ol-${bIdx}-${iIdx}`)}
                </li>
              ))}
            </ol>
          )
        }
        return (
          <p key={`b-${bIdx}`} className="whitespace-pre-line">
            {renderInlineMarkdown(block.text, `p-${bIdx}`)}
          </p>
        )
      })}
    </div>
  )
}
