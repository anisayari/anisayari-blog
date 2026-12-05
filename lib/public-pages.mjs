const compact = /^[a-f\d]{32}$/i
const dashed = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i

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
  return typeof slug === 'string' && slug.length > 0 && slug.length <= 180 &&
    !/[\\/\s?#\u0000-\u001f\u007f%]/.test(slug) && !['.', '..', 'api', '_next', 'feed', 'feed.xml', 'sitemap.xml', 'robots.txt'].includes(slug) &&
    !Object.hasOwn(Object.prototype, slug) && slug !== 'prototype'
}

export function listedPage(raw, index, aliases) {
  if (!safeSlug(raw)) return null
  const match = Object.hasOwn(index.canonicalPageMap, raw) ? index.canonicalPageMap[raw] :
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
    seen.add(cursor.id)
    if (!pageKey(cursor.parent_id)) return false
    cursor = records.get(cursor.parent_id)
  }
  return false
}
