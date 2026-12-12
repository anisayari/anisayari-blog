import { pageUrlAdditions, pageUrlOverrides, site } from './config'
import { getSiteMap } from './get-site-map'
import { listedPage, safeSlug } from './public-pages.mjs'
import type { PageProps } from './types'

const aliases = { ...pageUrlAdditions, ...pageUrlOverrides }

export async function resolveNotionPage(raw = site.rootNotionPageId): Promise<PageProps | null> {
  if (!safeSlug(raw)) return null
  const index = await getSiteMap()
  const pageId = listedPage(raw, index, aliases)
  if (!pageId) return null
  return { pageId, site: index.site, recordMap: index.pageMap[pageId] }
}
