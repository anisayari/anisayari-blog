import { getBlockTitle, getBlockValue } from 'notion-utils'
import type { SearchResults } from 'notion-types'
import { getSiteMap } from './get-site-map'
import { resolveNotionPage } from './resolve-notion-page'
import { author, description, name } from './config'
import { getSocialImageUrl } from './get-social-image-url'

export async function pageInfo(id: string) {
  const page = await resolveNotionPage(id)
  if (!page) return null
  const block = getBlockValue(page.recordMap.block[page.pageId])
  return {
    pageId: page.pageId, title: (getBlockTitle(block, page.recordMap) || name).slice(0, 170),
    author, detail: description, image: getSocialImageUrl(page.pageId), imageObjectPosition: 'center', authorImage: ''
  }
}

export async function search(term: string) {
  const result: SearchResults = { results: [], total: 0, recordMap: { block: {} } }
  if (!term) return result
  const index = await getSiteMap()
  for (const [id, page] of Object.entries(index.pageMap)) {
    const block = getBlockValue(page.block[id])
    const title = getBlockTitle(block, page) || name
    if (!title.toLocaleLowerCase('fr').includes(term)) continue
    result.total++
    if (result.results.length >= 20) continue
    // Supply only the matching page title and a link, never the full workspace.
    result.recordMap.block[id] = { role: 'reader', value: {
      id, type: 'page', alive: true, properties: { title: [[title]] },
      parent_id: block.parent_id, parent_table: 'block', version: 1, format: {}, permissions: [],
      created_by_table: '', created_by_id: '', last_edited_by_table: '', last_edited_by_id: '',
      created_time: 0, last_edited_time: 0
    } }
    result.results.push({ id, isNavigable: true, score: 1, highlight: { pathText: '', text: '' } })
  }
  return result
}
