// Minimal public API surface consumed by the sitemap, with no network or credentials.
export const id = n => String(n).repeat(8) + '-1111-1111-1111-111111111111'
export const root = id(1)
export const space = id(9)
export const rootNotionPageId = root.replaceAll('-', '')
export const site = { name: 'Carnet', domain: 'blog.test', rootNotionPageId, rootNotionSpaceId: space }
export const name = site.name
export const host = 'https://blog.test'
export const api = { getSocialImage: '/api/social-image' }
export const pageUrlOverrides = {}
export const inversePageUrlOverrides = {}
export const pageUrlAdditions = {}
export const includeNotionIdInUrls = false
export const notion = {}

export const parsePageId = value => value.replaceAll('-', '')
export const idToUuid = value => value.replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, '$1-$2-$3-$4-$5')
export const getBlockValue = entry => entry?.value?.value ?? entry?.value
export const getBlockTitle = block => block.title
export const getCanonicalPageId = (id, map) => getBlockValue(map.block[id]).slug
export const getBlockParentPage = (block, map) => getBlockValue(map.block[root])
export const getPageContentBlockIds = map => Object.keys(map.block)
export const getPageProperty = () => undefined

export function page(key, slug, options = {}) {
  return {
    role: 'reader',
    value: {
      id: key, alive: true, space_id: space, type: 'page', title: slug, slug,
      permissions: key === root ? [{ type: 'public_permission' }] : [],
      parent_id: key === root ? space : root, ...options
    }
  }
}

// Inspect the URLs given to RSS without depending on its XML formatter.
export default class Feed {
  items = []
  item({ url }) { this.items.push(url) }
  xml() { return this.items.join('\n') }
}
