import type { ExtendedRecordMap, NotionMap, NotionMapBox } from 'notion-types'
import { pageKey } from './public-pages.mjs'

type RecordValue = { id: string; alive: boolean; space_id?: string }

// The SDK accepts both envelope shapes. Check each role before unwrapping it.
function readable<T extends RecordValue>(entry: NotionMapBox<T>, id: string, space?: string): T | undefined {
  if (!pageKey(id) || !entry?.value || entry.role === 'none') return
  const wrapper = entry.value
  if (typeof wrapper !== 'object') return
  if ('role' in wrapper && wrapper.role === 'none') return
  const value = 'role' in wrapper ? wrapper.value : wrapper
  if (!value || pageKey(value.id) !== pageKey(id) || value.alive === false) return
  if (space && value.space_id && pageKey(value.space_id) !== pageKey(space)) return
  return value
}

function publicPermission(permissions: unknown) {
  return Array.isArray(permissions) &&
    permissions.some(permission => permission?.type === 'public_permission' && permission.role !== 'none')
}

function inheritsOrPublic(value: RecordValue) {
  if (!('permissions' in value) || !value.permissions) return true
  const permissions = value.permissions
  return Array.isArray(permissions) && (!permissions.length || publicPermission(permissions))
}

function visibleEntries<T extends RecordValue>(entries: NotionMap<T>, space: string): NotionMap<T> {
  return Object.fromEntries(Object.entries(entries || {}).filter(([id, entry]) => {
    const value = readable(entry, id, space)
    return value && inheritsOrPublic(value)
  }))
}

// Notion may repeat IDs inside grouped or nested collection results.
function visibleRows<T>(result: T, ids: Set<string>): T {
  if (!result || typeof result !== 'object') return result
  if (Array.isArray(result)) return result.map(item => visibleRows(item, ids)) as T
  return Object.fromEntries(Object.entries(result).map(([field, value]) => [
    field, field === 'blockIds' && Array.isArray(value)
      ? value.filter(id => ids.has(pageKey(id))) : visibleRows(value, ids)
  ])) as T
}

// Never send a rejected SDK envelope, its query results or its block URL to the browser.
export function publicRecords(
  page: ExtendedRecordMap,
  space: string,
  unavailable?: ReadonlySet<string>,
  verifiedRoot?: string
): ExtendedRecordMap {
  const block = visibleEntries(page.block, space)
  const collection = visibleEntries(page.collection, space)
  const collection_view = visibleEntries(page.collection_view, space)
  // Text and media often inherit access. Drop descendants of a known denied
  // record, even when another page's response contains only its children.
  const denied = new Set(unavailable)
  if (denied.size) {
    for (const id of Object.keys(block)) if (denied.has(pageKey(id))) delete block[id]
  }
  const children = new Map<string, { id: string; drop: () => void }[]>()
  function track<T extends RecordValue & { parent_id: string }>(source: NotionMap<T>, visible: NotionMap<T>) {
    for (const id of Object.keys(source || {})) {
      const key = pageKey(id)
      if (!key) continue
      const value = readable(visible[id], id, space)
      if (!value) {
        denied.add(key)
        continue
      }
      const parent = pageKey(value.parent_id)
      // The configured root's access was verified against its full ancestry.
      // Its enclosing pages are outside the blog and must not be published.
      if (!parent || key === verifiedRoot || ('permissions' in value && publicPermission(value.permissions))) continue
      if (!children.has(parent)) children.set(parent, [])
      children.get(parent).push({ id: key, drop: () => { delete visible[id] } })
    }
  }
  track(page.block, block)
  track(page.collection, collection)
  track(page.collection_view, collection_view)
  for (const id of denied) {
    for (const child of children.get(id) || []) {
      child.drop()
      denied.add(child.id)
    }
  }
  const visible = new Set<string>(Object.keys(block).map(pageKey))
  for (const [id, entry] of Object.entries(block)) {
    const wrapper = entry.value
    const value = 'role' in wrapper ? wrapper.value : wrapper
    if (!('content' in value) || !Array.isArray(value.content)) continue
    const content = value.content.filter(key => visible.has(pageKey(key)))
    if (content.length === value.content.length) continue
    const updated = { ...value, content }
    block[id] = { ...entry, value: 'role' in wrapper ? { ...wrapper, value: updated } : updated } as typeof entry
  }
  const collection_query = Object.fromEntries(Object.entries(page.collection_query || {})
    .filter(([id]) => Object.hasOwn(collection, id))
    .map(([id, views]) => [id, Object.fromEntries(Object.entries(views)
      .filter(([view]) => Object.hasOwn(collection_view, view))
      .map(([view, result]) => [view, visibleRows(result, visible)]))]))
  return { block, collection, collection_view, collection_query, signed_urls: {}, notion_user: {} }
}

// A permission on an unrelated block in the same response does not grant access.
export function publicPage(page: ExtendedRecordMap, id: string, space?: string) {
  if (!pageKey(id)) return false
  let cursor = id
  const visited = new Set<string>()
  while (cursor && !visited.has(cursor) && visited.size < 64) {
    visited.add(cursor)
    const block = readable(page?.block?.[cursor], cursor, space)
    if (!block || !pageKey(block.space_id)) return false
    space ||= block.space_id
    if (id === cursor && !['page', 'collection_view_page'].includes(block.type)) return false
    if ('permissions' in block && block.permissions?.length) {
      return publicPermission(block.permissions)
    }
    if (!pageKey(block.parent_id)) return false
    if (block.parent_table === 'collection') {
      const collection = readable(page.collection?.[block.parent_id], block.parent_id, space)
      if (!collection || !inheritsOrPublic(collection) || !pageKey(collection.parent_id)) return false
      cursor = collection.parent_id
    } else {
      cursor = block.parent_id
    }
  }
  return false
}
