import assert from 'node:assert/strict'
import test from 'node:test'
import { belowPage, configuredPage, listedPage, pageKey, safeSlug, searchTerm } from '../lib/public-pages.mjs'
import { publicPage } from '../lib/acl.ts'

const root = '12345678-1234-1234-1234-123456789abc'
const child = '23456789-1234-1234-1234-123456789abc'
const third = '34567890-1234-1234-1234-123456789abc'
const space = '44444444-4444-4444-4444-444444444444'
const value = { id: root, type: 'page', space_id: space, alive: true, permissions: [{ type: 'public_permission' }] }
const entries = { [root]: { role: 'reader', value } }

test('empty configuration, canonical IDs and malformed values', () => {
  assert.equal(configuredPage(''), '')
  assert.equal(configuredPage(null), '')
  assert.equal(configuredPage(root.toUpperCase()), root.replaceAll('-', ''))
  for (const id of [root + '\n', 'x-' + root, ['1'], 'https://example.com/' + root, ' ', false]) {
    assert.equal(pageKey(id), null)
    assert.throws(() => configuredPage(id))
  }
})

test('only site members may be resolved, even when an alias exists', () => {
  const index = { canonicalPageMap: { sujet: child }, pageMap: { [root]: {}, [child]: {} } }
  const aliases = { test: pageKey(child), disparu: third }
  for (const input of ['sujet', 'test', child, pageKey(child)]) assert.equal(listedPage(input, index, aliases), child)
  for (const input of ['disparu', third, 'sujet-' + child, '__proto__', 'constructor', 'toString', null]) {
    assert.equal(listedPage(input, index, aliases), null)
  }
  delete index.pageMap[child]
  assert.equal(listedPage('sujet', index, aliases), null)
})

test('paths cannot escape the canonical route or shadow framework endpoints', () => {
  for (const input of ['//example.com', 'x\\y', '%2e%2e', '.', '..', 'api', 'feed.xml', '#x', 'x?limit=1', 'a'.repeat(181)]) {
    assert.equal(safeSlug(input), false)
  }
  assert.equal(safeSlug('nouvelles-de-l’été'), true)
})

test('ancestry stops on a cycle, a revoked parent or an unrelated mention', () => {
  const parent = { id: third, parent_id: root }
  const node = { id: child, parent_id: third }
  const map = new Map([[root, value], [third, parent], [child, node]])
  assert.equal(belowPage(node, root, map), true)
  parent.alive = false
  assert.equal(belowPage(node, root, map), false)
  parent.alive = true
  parent.parent_id = child
  assert.equal(belowPage(node, root, map), false)
  map.delete(third)
  assert.equal(belowPage(node, root, map), false)
})

test('rejects inaccessible pages, wrong workspace or returned ID, including nested SDK records', () => {
  const page = { block: entries }
  assert.equal(publicPage(page, root, space), true)
  assert.equal(publicPage(page, child, space), false)
  assert.equal(publicPage(page, root, third), false)
  assert.equal(publicPage({ block: { [root]: { role: 'reader', value: entries[root] } } }, root, space), true)
  for (const bad of [{ alive: false }, { id: child }, { type: 'image' }, { permissions: [{ type: 'user_permission' }] }]) {
    assert.equal(publicPage({ block: { [root]: { role: 'reader', value: { ...value, ...bad } } } }, root, space), false)
  }
  for (const item of [{ role: 'none', value }, { role: 'reader', value: { role: 'none', value } }]) {
    assert.equal(publicPage({ block: { [root]: item } }, root, space), false)
  }
})

test('a public neighbour cannot make the root public', () => {
  const record = { block: { ...entries, [child]: { role: 'reader', value: { ...value, id: child, permissions: undefined } } } }
  assert.equal(publicPage(record, child, space), false)
  record.block[child].value.parent_id = root
  assert.equal(publicPage(record, child, space), true)
  record.block[child].value.parent_id = child
  assert.equal(publicPage(record, child, space), false)
})

test('search accepts a short text only and never forwards provider options', () => {
  assert.equal(searchTerm({ query: '  ÉTÉ  ' }), 'été')
  assert.equal(searchTerm({ query: '' }), '')
  for (const body of [null, [], {}, { query: ['x'] }, { query: 'x', ancestorId: child }, { query: 'x'.repeat(101) }, { query: 'a\n' }]) {
    assert.equal(searchTerm(body), null)
  }
})

test('public title refresh replaces revoked rows, counts all matches and limits disclosure', async () => {
  const { indexTitles, matchTitles } = await import('../lib/title-index.mjs')
  let reads = 0
  const pages = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [String(i), { title: 'Été ' + i }]))
  const describe = (_, page) => { reads++; return { title: page.title, parent: 'private' } }
  const first = indexTitles(pages, describe)
  const result = matchTitles(first, ' E\u0301TÉ ')
  assert.equal(result.total, 25)
  assert.equal(result.rows.length, 20)
  assert.equal(result.rows[0].parent, '')
  assert.equal(matchTitles(first, '   ').total, 0)
  assert.equal(reads, 25)
  delete pages['0']
  const second = indexTitles(pages, describe)
  assert.equal(matchTitles(second, 'été 0').total, 0)
  assert.equal(matchTitles(second, 'été').total, 24)
})
