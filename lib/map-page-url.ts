import { parsePageId } from 'notion-utils'

import { pageKey } from './public-pages.mjs'
import type { Site } from './types'

// Links, previews and canonical metadata use the paths from the same public
// snapshot. A partial record map need not contain the destination's title.
function pagePath(site: Site, pageId: string) {
  const id = pageKey(pageId) || (pageId && pageKey(parsePageId(pageId, { uuid: false })))
  if (!id) return '/404'
  if (id === site.rootNotionPageId) return '/'
  const path = site.pagePaths?.[id]
  return path ? '/' + encodeURIComponent(path) : '/404'
}

export const mapPageUrl =
  (site: Site, searchParams: URLSearchParams) =>
  (pageId = '') => {
    const path = pagePath(site, pageId)
    return [path, searchParams.toString()].filter(Boolean).join('?')
  }

export const getCanonicalPageUrl = (site: Site, pageId: string) =>
  'https://' + site.domain + pagePath(site, pageId)
