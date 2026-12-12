import type { Block, Collection } from 'notion-types'
import { indexTitles } from './title-index.mjs'
import { getBlockTitle, getBlockValue, getPageContentBlockIds, idToUuid } from 'notion-utils'
import { publicPage, publicRecords } from './acl'
import { includeNotionIdInUrls, name, pageUrlAdditions, pageUrlOverrides, site } from './config'
import { getCanonicalPageId } from './get-canonical-page-id'
import { notion } from './notion-api'
import { belowPage, canonicalRoutes, pageKey } from './public-pages.mjs'
import type { SiteMap } from './types'

const PAGE_LIMIT = 128
type Snapshot = { map: SiteMap; titles: ReturnType<typeof indexTitles> }
let current: Snapshot | undefined
let expires = 0
let pending: Promise<Snapshot> | undefined

export async function buildSiteMap(root: string, space: string, client = notion): Promise<SiteMap> {
  const index: SiteMap = { site: { ...site }, pageMap: {}, canonicalPageMap: {} }
  const rootKey = pageKey(root)
  if (!rootKey) return index
  const first = idToUuid(rootKey)
  const queue = new Set([first])
  const unavailable = new Set<string>()
  const deadline = AbortSignal.timeout(8000)
  const ofetchOptions = { signal: deadline, retry: 0, redirect: 'error' as const }
  async function visit(id: string) {
    try {
      const response = await client.getPage(id, {
        concurrency: 2, fetchRelationPages: false, collectionReducerLimit: PAGE_LIMIT,
        signFileUrls: false, ofetchOptions
      })
      if (!publicPage(response, id, space)) return
      space ||= getBlockValue(response.block[id]).space_id
      const page = publicRecords(response, space)
      if (!page.block[id]) return
      for (const key of Object.keys(response.block)) {
        if (!Object.hasOwn(page.block, key) && pageKey(key)) unavailable.add(pageKey(key))
      }
      const blocks = Object.values(page.block).map(item => getBlockValue(item)).filter(Boolean)
      const records = new Map<string, Block | Collection>(blocks.map(value => [value.id, value]))
      for (const item of Object.values(page.collection || {})) {
        const collection = getBlockValue(item)
        if (collection) records.set(collection.id, collection)
      }
      for (const child of blocks) {
        if (!['page', 'collection_view_page'].includes(child.type)) continue
        unavailable.add(pageKey(child.id))
        if (queue.size < PAGE_LIMIT && pageKey(child.space_id) === pageKey(space) &&
          belowPage(child, id, records)) queue.add(child.id)
      }
      index.pageMap[id] = page
    } catch {
      // A revoked child must disappear without leaking its ID or provider error.
      if (id === first) throw new Error('Blog indisponible')
    }
  }
  await visit(first)
  if (!index.pageMap[first]) return index
  async function processQueue(it: Iterator<string>, handle: (id: string) => Promise<void>) {
    const worker = async () => {
      while (!deadline.aborted) {
        const next = it.next()
        if (next.done) return
        await handle(next.value)
      }
    }
    await Promise.all([worker(), worker(), worker()])
  }
  const iter = queue.values()
  iter.next()
  await processQueue(iter, visit)

  // A page in the parent's original response can have been revoked by the
  // time its own read completes. Reconcile *every* copy before signing media.
  for (const id of Object.keys(index.pageMap)) unavailable.delete(pageKey(id))
  let removed = false
  do {
    removed = false
    for (const [id, source] of Object.entries(index.pageMap)) {
      const page = publicRecords(source, space, unavailable, rootKey)
      if (page.block[id]) {
        index.pageMap[id] = page
      } else {
        // An inherited ancestor may have changed between two SDK responses.
        unavailable.add(pageKey(id))
        delete index.pageMap[id]
        removed = true
      }
    }
  } while (removed)
  const paths: [string, string][] = []
  for (const id of queue) {
    const page = index.pageMap[id]
    if (page && id !== first) {
      paths.push([id, getCanonicalPageId(id, page, { uuid: includeNotionIdInUrls })])
    }
  }
  index.canonicalPageMap = canonicalRoutes(paths, { ...pageUrlAdditions, ...pageUrlOverrides })
  index.site.rootNotionPageId = rootKey
  index.site.pagePaths = Object.fromEntries(Object.entries(index.canonicalPageMap)
    .map(([path, id]) => [pageKey(id), path]))
  await processQueue(Object.keys(index.pageMap).values(), async id => {
    const page = index.pageMap[id]
    try {
      const contentBlockIds = getPageContentBlockIds(page, id).filter(key => Object.hasOwn(page.block, key))
      await client.addSignedUrls({ recordMap: page, contentBlockIds, ofetchOptions })
    } catch {
      // Text remains readable if the optional signing service is unavailable.
      page.signed_urls = {}
    }
  })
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
