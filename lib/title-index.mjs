export const normalizeSearch = text => text.normalize('NFD')
  .replace(/\p{M}+/gu, '')
  .toLocaleLowerCase('fr')
  .replace(/[’‘]/g, "'")
  .replace(/œ/g, 'oe')
  .replace(/\s+/g, ' ')
  .trim()

// Called once per successful public sitemap refresh. Do not retain source blocks.
export function indexTitles(pages, describe) {
  return Object.entries(pages).map(([id, page]) => {
    const { title, parent } = describe(id, page)
    return { id, title, normalized: normalizeSearch(title), parent: Object.hasOwn(pages, parent) ? parent : '' }
  })
}

export function matchTitles(index, query) {
  const term = normalizeSearch(query)
  const rows = []
  let total = 0
  if (term) {
    for (const row of index) {
      if (!row.normalized.includes(term)) continue
      total++
      if (rows.length < 20) rows.push(row)
    }
  }
  return { rows, total }
}
