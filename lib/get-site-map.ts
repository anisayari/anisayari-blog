import type { Block, Collection } from 'notion-types'
import { indexTitles } from './title-index.mjs'
import { getBlockTitle, getBlockValue, idToUuid } from 'notion-utils'
import { publicPage } from './acl'
import { includeNotionIdInUrls, name, site } from './config'
import { getCanonicalPageId } from './get-canonical-page-id'
import { notion } from './notion-api'
import { belowPage, pageKey, safeSlug } from './public-pages.mjs'
import type { SiteMap } from './types'

const PAGE_LIMIT = 128
type Snapshot = { map: SiteMap; titles: ReturnType<typeof indexTitles> }
let current: Snapshot | undefined
let expires = 0
let pending: Promise<Snapshot> | undefined

export async function buildSiteMap(root: string, space: string, client = notion): Promise<SiteMap> {
  const index: SiteMap = { site, pageMap: {}, canonicalPageMap: {} }
  if (!root) return index
  const first = idToUuid(root)
  const queue = new Set([first])
  const deadline = AbortSignal.timeout(8000)
  async function visit(id: string) {
    try {
      const page = await client.getPage(id, {
        concurrency: 2, fetchRelationPages: false, collectionReducerLimit: PAGE_LIMIT,
        ofetchOptions: { signal: deadline, retry: 0, redirect: 'error' }
      })
      if (!publicPage(page, id, space)) return
      const block = getBlockValue(page.block[id])
      space ||= block.space_id
      const path = getCanonicalPageId(id, page, { uuid: includeNotionIdInUrls })
      // Discard user directories and non-content tables returned by the SDK.
      index.pageMap[id] = {
        block: page.block, collection: page.collection, collection_view: page.collection_view,
        collection_query: page.collection_query, signed_urls: page.signed_urls, notion_user: {}
      }
      if (id !== first && safeSlug(path) && !Object.hasOwn(index.canonicalPageMap, path)) {
        index.canonicalPageMap[path] = id
      }
      const blocks = Object.values(page.block).map(item => item?.role === 'none' ? undefined : getBlockValue(item)).filter(Boolean)
      const records = new Map<string, Block | Collection>(blocks.map(value => [value.id, value]))
      for (const item of Object.values(page.collection || {})) {
        const collection = getBlockValue(item)
        if (collection && item.role !== 'none') records.set(collection.id, collection)
      }
      for (const child of blocks) {
        if (queue.size >= PAGE_LIMIT) break
        if (['page', 'collection_view_page'].includes(child.type) &&
          pageKey(child.space_id) === pageKey(space) && belowPage(child, id, records)) queue.add(child.id)
      }
    } catch {
      // A revoked child must disappear without leaking its ID or provider error.
      if (id === first) throw new Error('Blog indisponible')
    }
  }
  await visit(first)
  if (!index.pageMap[first]) return index
  const it = queue.values()
  it.next()
  const worker = async () => {
    while (!deadline.aborted) {
      const next = it.next()
      if (next.done) return
      await visit(next.value)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return index
}

async function snapshot() {
  if (current && expires > Date.now()) return current
  pending ??= buildSiteMap(site.rootNotionPageId, site.rootNotionSpaceId).then(index => {
    const titles = indexTitles(index.pageMap, id => {
      const page = index.pageMap[id]
      const block = getBlockValue(page.block[id])
      return { title: getBlockTitle(block, page) || name, parent: block.parent_id }
    })
    current = { map: index, titles }
    expires = Date.now() + 60_000
    return current
  }).finally(() => { pending = undefined })
  return pending
}

export async function getSiteMap() { return (await snapshot()).map }
export async function getPublicTitles() { return (await snapshot()).titles }
