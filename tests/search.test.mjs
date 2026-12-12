import assert from 'node:assert/strict'
import test from 'node:test'
import { searchLinks } from '../lib/search-policy.mjs'
import { indexTitles, matchTitles, normalizeSearch } from '../lib/title-index.mjs'
import { id } from './fixtures/notion.mjs'

test('French title search tolerates accents, apostrophes, ligatures and extra spaces', () => {
  const title = 'L’actualité des œuvres abîmées'
  const items = indexTitles({ a: { title } }, (_, page) => page)
  for (const term of ["l'actualite", 'ŒUVRES    ABIMEES', 'oeuvres', 'e\u0301es']) {
    assert.equal(matchTitles(items, term).rows[0].title, title)
  }
  assert.equal(normalizeSearch('  ÉTÉ  '), 'ete')
  assert.equal(matchTitles(items, '\u0301').total, 0)
})

function response() {
  const key = id(2)
  const value = { id: key, type: 'page', alive: true, properties: { title: [['Été']] } }
  return {
    results: [{ id: key, isNavigable: true }], total: 1,
    recordMap: { block: { [key]: { role: 'reader', value } } }
  }
}

test('search links keep the public route and options, skipping unavailable pages', () => {
  const res = response()
  res.results[0].highlight = { html: 'ignore' }
  assert.deepEqual(searchLinks(res, () => '/ete?lite=true'), {
    links: [{ id: id(2), title: 'Été', href: '/ete?lite=true' }], total: 1
  })
  assert.deepEqual(searchLinks(res, () => '/404?lite=true'), { links: [], total: 0 })
  res.recordMap.block[id(2)].role = 'none'
  assert.throws(() => searchLinks(res, () => '/ete'))
})

test('incomplete or inconsistent responses cannot be mistaken for a successful search', () => {
  const invalid = response()
  invalid.recordMap.block[id(2)].value.id = id(3)
  const brokenTitle = response()
  brokenTitle.recordMap.block[id(2)].value.properties.title = 'not a rich text array'
  const repeated = response()
  repeated.results.push(repeated.results[0])
  repeated.total = 2
  for (const res of [null, {}, invalid, brokenTitle, repeated, { ...response(), total: -1 }, { ...response(), results: [null] }]) {
    assert.throws(() => searchLinks(res, () => '/ete'))
  }
})
