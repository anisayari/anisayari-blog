const compact = /^[a-f\d]{32}$/i
const dashed = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const reserved = new Set([
  '.', '..', '404', '500', '_app', '_document', '_error', 'api', '_next',
  'feed', 'feed.xml', 'sitemap.xml', 'robots.txt', 'manifest.json',
  '404.png', 'error.png', 'favicon.ico', 'favicon.png', 'favicon-128x128.png', 'favicon-192x192.png'
])

export function pageKey(id) {
  return typeof id === 'string' && (compact.test(id) || dashed.test(id))
    ? id.replaceAll('-', '').toLowerCase()
    : null
}

export function configuredPage(input) {
  if (input === '' || input == null) return ''
  const id = pageKey(input)
  if (!id) throw new Error('Identifiant de page Notion invalide')
  return id
}

export function safeSlug(slug) {
  return typeof slug === 'string' && slug.length > 0 && slug.length <= 180 && slug.isWellFormed() &&
    !/[\\/\s?#\u0000-\u001f\u007f%]/.test(slug) && !reserved.has(slug.toLowerCase()) &&
    !Object.hasOwn(Object.prototype, slug) && slug !== 'prototype'
}

// Never let completion order decide which article a duplicate title opens.
// Each article remains reachable by ID, including articles named after a route.
export function canonicalRoutes(pages, aliases) {
  const counts = new Map()
  for (const [, path] of pages) counts.set(path, (counts.get(path) || 0) + 1)
  return Object.fromEntries(pages.map(([id, path]) => {
    const key = pageKey(id)
    const allowed = safeSlug(path) && !pageKey(path) && (
      Object.hasOwn(aliases, path) ? pageKey(aliases[path]) === key : counts.get(path) === 1
    )
    return [allowed ? path : key, id]
  }))
}

export function listedPage(raw, index, aliases) {
  if (!safeSlug(raw)) return null
  const match = pageKey(raw) ? raw : Object.hasOwn(index.canonicalPageMap, raw) ? index.canonicalPageMap[raw] :
    Object.hasOwn(aliases, raw) ? aliases[raw] : raw
  const key = pageKey(match)
  return key ? Object.keys(index.pageMap).find(id => pageKey(id) === key) || null : null
}

export function searchTerm(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
    Object.keys(body).some(k => k !== 'query') || typeof body.query !== 'string' ||
    body.query.length > 100 || /[\u0000-\u001f\u007f]/.test(body.query)) return null
  return body.query.trim().toLocaleLowerCase('fr')
}

export function belowPage(block, parent, records) {
  const seen = new Set()
  let cursor = block
  while (cursor && !seen.has(cursor.id) && seen.size < 64) {
    if (cursor.alive === false || !pageKey(cursor.id)) return false
    if (pageKey(cursor.id) === pageKey(parent)) return true
    // A nested page must be discovered from its own verified parent.
    if (cursor !== block && ['page', 'collection_view_page'].includes(cursor.type)) return false
    seen.add(cursor.id)
    if (!pageKey(cursor.parent_id)) return false
    cursor = records.get(cursor.parent_id)
  }
  return false
}
