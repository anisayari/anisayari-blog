import { pageUrlAdditions, pageUrlOverrides, site } from './config'
import { getSiteMap } from './get-site-map'
import { listedPage } from './public-pages.mjs'
import type { PageProps } from './types'

const aliases = { ...pageUrlAdditions, ...pageUrlOverrides }

export async function resolveNotionPage(raw = site.rootNotionPageId): Promise<PageProps | null> {
  const index = await getSiteMap()
  const pageId = listedPage(raw, index, aliases)
  if (!pageId) return null
  return { pageId, site, recordMap: index.pageMap[pageId] }
}
