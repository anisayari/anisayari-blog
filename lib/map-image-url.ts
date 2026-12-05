import type { Block } from 'notion-types'
import { defaultMapImageUrl } from 'notion-utils'

const images = new Set(['app.notion.com', 'www.notion.so', 'notion.so', 'images.unsplash.com',
  'file.notion.so', 'file.notion.com', 'img.notionusercontent.com', 'pbs.twimg.com', 'abs.twimg.com'])

export function mapImageUrl(url: string, block: Block) {
  if (!url) return null
  const src = defaultMapImageUrl(url, block)
  if (!src) return null
  if (/^\/(?![\/\\])/.test(src)) return src
  try {
    const value = new URL(src)
    return value.protocol === 'https:' && !value.port && !value.username && !value.password && images.has(value.hostname) ? value.href : null
  } catch {
    return null
  }
}
