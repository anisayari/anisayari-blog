import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { id, root, page, space, notion, getBlockValue } from './fixtures/notion.mjs'
import { canonicalRoutes, listedPage, pageKey } from '../lib/public-pages.mjs'
import { publicPage } from '../lib/acl.ts'

// Use the production traversal and handlers. Only replace their external SDK,
// configured origin and RSS formatter. Next normally resolves extensionless imports.
const lib = new URL('../lib/', import.meta.url).href
const pages = new URL('../pages/', import.meta.url).href
const fixture = new URL('./fixtures/notion.mjs', import.meta.url).href
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.startsWith(lib) || context.parentURL?.startsWith(pages)) {
      if (['notion-utils', './notion-api', './config', '@/lib/config', 'rss'].includes(specifier)) {
        return { url: fixture, shortCircuit: true }
      }
      if (specifier.startsWith('@/lib/') || (specifier.startsWith('./') && !specifier.endsWith('.mjs'))) {
        const name = specifier.replace(/^@\/lib\//, '')
        return { url: new URL(name + '.ts', lib).href, shortCircuit: true }
      }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url === pages + 'sitemap.xml.tsx' || url === pages + 'feed.tsx') {
      // The two XML routes contain only TypeScript, no JSX.
      return { format: 'module-typescript', source: readFileSync(new URL(url)), shortCircuit: true }
    }
    return next(url, context)
  }
})
const { buildSiteMap } = await import('../lib/get-site-map.ts')
const { getCanonicalPageUrl, mapPageUrl } = await import('../lib/map-page-url.ts')
const { articleProps, homeProps } = await import('../lib/reader.ts')
const { getServerSideProps: sitemap } = await import('../pages/sitemap.xml.tsx')
const { getServerSideProps: feed } = await import('../pages/feed.tsx')
hooks.deregister()

const [a, b, c, media, collection, view, nested] = [2, 3, 4, 5, 6, 7, 8].map(id)

test('a revoked child disappears from every parent, collection and media signing call', async () => {
  const block = {
    [root]: { role: 'reader', value: page(root, 'carnet', { content: [a, b] }) },
    [a]: page(a, 'retiré', { content: [media, nested] }),
    [b]: page(b, 'public'),
    [nested]: page(nested, 'descendant', { parent_id: a }),
    [media]: page(media, 'image', { type: 'image', parent_id: a })
  }
  const source = {
    block,
    collection: { [collection]: page(collection, 'collection', { type: 'collection' }) },
    collection_view: { [view]: page(view, 'view', { type: 'collection_view' }) },
    collection_query: { [collection]: { [view]: { groups: [{ blockIds: [a, b] }] } } }
  }
  for (const reason of ['private', 'error']) {
    const signed = [], visited = []
    const index = await buildSiteMap(root, space, {
      async getPage(id) {
        visited.push(id)
        if (id === b) {
          // A separate SDK response can include an image but omit its parent.
          const copy = { ...block }
          delete copy[a]
          return { ...source, block: copy }
        }
        if (id !== a) return source
        if (reason === 'error') throw Error('provider diagnostic')
        return { block: { [a]: { ...block[a], role: 'none' } } }
      },
      async addSignedUrls({ contentBlockIds }) { signed.push(...contentBlockIds) }
    })
    assert.deepEqual(visited, [root, a, b])
    assert.deepEqual(Object.keys(index.pageMap), [root, b])
    for (const item of [a, nested, media]) {
      assert(!signed.includes(item))
      assert(!JSON.stringify(index).includes(item))
    }
    for (const map of Object.values(index.pageMap)) {
      assert.deepEqual(getBlockValue(map.block[root]).content, [b])
      assert.deepEqual(map.collection_query[collection][view].groups[0].blockIds, [b])
    }
    assert(!JSON.stringify(index).includes('retiré'))
    assert.deepEqual(getBlockValue(block[root]).content, [a, b])
    assert.deepEqual(source.collection_query[collection][view].groups[0].blockIds, [a, b])
  }
})

test('inherited article access stops at an explicitly private collection', () => {
  const map = {
    block: { [root]: page(root, 'carnet'), [a]: page(a, 'article', { parent_id: collection, parent_table: 'collection' }) },
    collection: { [collection]: page(collection, 'c', { permissions: [{ type: 'user_permission' }] }) }
  }
  assert.equal(publicPage(map, a, space), false)
})

test('ambiguous and reserved paths keep distinct, stable links without stealing aliases or IDs', async () => {
  const rows = [[a, 'article'], [b, 'article'], [c, 'feed']]
  const aliases = { article: pageKey(b) }
  assert.deepEqual(canonicalRoutes(rows, aliases), { [pageKey(a)]: a, article: b, [pageKey(c)]: c })
  assert.deepEqual(canonicalRoutes(rows.toReversed(), aliases), canonicalRoutes(rows, aliases))
  for (const path of ['404', '500', 'robots.txt', pageKey(b), 'x'.repeat(181), 'bad?link', '\ud800', null]) {
    assert.deepEqual(canonicalRoutes([[a, path]], {}), { [pageKey(a)]: a })
  }
  const block = Object.fromEntries([[root, 'carnet'], ...rows].map(([key, title]) => [key, page(key, title)]))
  const index = await buildSiteMap(root, space, {
    async getPage() { return { block } },
    async addSignedUrls({ recordMap }) {
      recordMap.signed_urls[media] = 'partial'
      throw Error('media unavailable')
    }
  })
  const link = mapPageUrl(index.site, new URLSearchParams('lite=true'))
  assert.equal(link(root), '/?lite=true')
  assert.equal(link(nested), '/404?lite=true')
  assert.equal(Object.keys(index.canonicalPageMap).length, 3)
  for (const [key] of rows) {
    const path = pageKey(key)
    assert.equal(link(key), '/' + path + '?lite=true')
    assert.equal(getCanonicalPageUrl(index.site, key), 'https://blog.test/' + path)
    assert.equal(listedPage(path, index, {}), key)
    assert.deepEqual(index.pageMap[key].signed_urls, {})
  }
})

function request(method = 'GET', pageId = 'carnet') {
  return {
    req: { method }, params: { pageId },
    res: {
      statusCode: 200, headers: {},
      setHeader(key, value) { this.headers[key] = value },
      end(value) { this.ended = true; this.body = value }
    }
  }
}

test('reader, XML, and feed agree on public URLs, missing articles and a failed refresh', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const slug = 'été&archives'
  const source = {
    block: {
      [root]: page(root, 'carnet'),
      [a]: page(a, slug, { parent_table: 'collection', parent_id: collection })
    },
    collection: { [collection]: page(collection, 'c', { type: 'collection' }) }
  }
  notion.getPage = async () => source
  notion.addSignedUrls = async () => {}
  const home = request()
  const front = await homeProps(home)
  assert.equal(front.props.page.pageId, root)
  assert.equal(home.res.headers['Cache-Control'], 'private, no-store')
  assert(!('revalidate' in front))
  const article = await articleProps(request('GET', slug))
  assert.equal(article.props.pageId, a)
  const href = getCanonicalPageUrl(article.props.site, a)
  assert.equal(href, 'https://blog.test/' + encodeURIComponent(slug))
  assert.deepEqual(await articleProps(request('GET', 'missing')), { notFound: true })
  for (const route of [sitemap, feed]) {
    const { req, res } = request()
    await route({ req, res })
    assert.equal(res.statusCode, 200)
    assert(res.body.includes(href))
    const head = request('HEAD')
    await route(head)
    assert.equal(head.res.statusCode, 200)
    assert(head.res.ended)
    assert.equal(head.res.body, undefined)
    const post = request('POST')
    await route(post)
    assert.equal(post.res.statusCode, 405)
    assert.equal(post.res.headers.Allow, 'GET, HEAD')
  }
  now += 61_000
  notion.getPage = async () => { throw Error('private provider diagnostic') }
  const offline = request()
  assert.deepEqual(await homeProps(offline), { props: { page: null } })
  assert.equal(offline.res.headers['Cache-Control'], 'private, no-store')
  for (const route of [articleProps, sitemap, feed]) {
    const ctx = request('GET', slug)
    const result = await route(ctx)
    assert.equal(ctx.res.statusCode, 503)
    assert.equal(ctx.res.headers['Retry-After'], '60')
    assert.equal(ctx.res.headers['Cache-Control'], 'no-store')
    assert(!JSON.stringify([ctx.res.body, result]).includes('provider diagnostic'))
    assert(!JSON.stringify([ctx.res.body, result]).includes(slug))
  }
  notion.getPage = async id => id === a ? { block: {} } : source
  assert.deepEqual(await articleProps(request('GET', slug)), { notFound: true })
  const after = request()
  await sitemap(after)
  assert(!after.res.body.includes(href))
  assert(!JSON.stringify(await homeProps(request())).includes(slug))
  now += 61_000
  notion.getPage = async () => ({ block: {} })
  assert.deepEqual(await homeProps(request()), { props: { page: null } })
})

test('a configured root can inherit access without exposing the enclosing page', async () => {
  const block = {
    [c]: page(c, 'outside', { parent_id: space, permissions: [{ type: 'public_permission' }] }),
    [root]: page(root, 'carnet', { parent_id: c, permissions: [] }),
    [a]: page(a, 'article')
  }
  const index = await buildSiteMap(root, space, {
    async getPage() { return { block } },
    async addSignedUrls() {}
  })
  assert.deepEqual(Object.keys(index.pageMap), [root, a])
  assert.deepEqual(index.canonicalPageMap, { article: a })
  assert(!JSON.stringify(index).includes('outside'))
})
