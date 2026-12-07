// Called once per successful public sitemap refresh. Do not retain source blocks.
const normalize = text => text.normalize('NFC').toLocaleLowerCase('fr')

export function indexTitles(pages, describe) {
  return Object.entries(pages).map(([id, page]) => {
    const { title, parent } = describe(id, page)
    return { id, title, normalized: normalize(title), parent: Object.hasOwn(pages, parent) ? parent : '' }
  })
}

export function matchTitles(index, query) {
  const term = normalize(query.trim())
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
