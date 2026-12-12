import { pageKey } from './public-pages.mjs'

// The endpoint returns at most 20 public page titles. Use only text and URLs
// from this page's public route map, even if the index changed in the meantime.
export function searchLinks(response, mapPageUrl) {
  const { results, recordMap, total } = response ?? {}
  if (!Array.isArray(results) || results.length > 20 || !recordMap?.block ||
    !Number.isSafeInteger(total) || results.length !== Math.min(total, 20)) {
    throw new Error('Résultats de recherche invalides')
  }

  const links = []
  const seen = new Set()
  for (const result of results) {
    const id = result?.id
    const entry = recordMap.block[id]
    const page = entry?.value
    const parts = page?.properties?.title
    const title = Array.isArray(parts) && Array.isArray(parts[0]) ? parts[0][0] : null
    if (!pageKey(id) || seen.has(id) || result.isNavigable !== true || entry?.role !== 'reader' ||
      page?.type !== 'page' || page.id !== id || page.alive !== true ||
      typeof title !== 'string' || !title.trim()) {
      throw new Error('Titre de recherche invalide')
    }
    seen.add(id)
    const href = mapPageUrl(id)
    if (href.split('?')[0] !== '/404') links.push({ id, title, href })
  }
  return { links, total: links.length === results.length ? total : links.length }
}
