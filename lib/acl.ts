import { getBlockValue } from 'notion-utils'
import type { ExtendedRecordMap } from 'notion-types'
import { pageKey } from './public-pages.mjs'

// A permission on an unrelated block in the same response does not grant access.
export function publicPage(page: ExtendedRecordMap, id: string, space?: string) {
  if (!pageKey(id)) return false
  let cursor = id
  const visited = new Set<string>()
  while (cursor && !visited.has(cursor) && visited.size < 64) {
    visited.add(cursor)
    const entry = page?.block?.[cursor]
    if (!entry?.value || entry.role === 'none' || ('role' in entry.value && entry.value.role === 'none')) return false
    const block = getBlockValue(entry)
    if (!block || pageKey(block.id) !== pageKey(cursor) || block.alive === false || !pageKey(block.space_id)) return false
    space ||= block.space_id
    if (pageKey(block.space_id) !== pageKey(space)) return false
    if (id === cursor && !['page', 'collection_view_page'].includes(block.type)) return false
    if ('permissions' in block && block.permissions?.length) {
      return block.permissions.some(permission => permission.type === 'public_permission')
    }
    if (block.parent_table === 'collection') {
      const collection = getBlockValue(page.collection?.[block.parent_id])
      if (!collection || collection.alive === false) return false
      cursor = collection.parent_id
    } else {
      cursor = block.parent_id
    }
  }
  return false
}
