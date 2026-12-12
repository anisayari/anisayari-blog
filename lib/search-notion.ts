import type { SearchParams, SearchResults } from './types'
import { api } from './config'

export async function searchNotion({ query }: SearchParams, signal = AbortSignal.timeout(10000)): Promise<SearchResults> {
  const res = await fetch(api.searchNotion, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }), signal
  })
  if (!res.ok) throw new Error('Recherche indisponible')
  return res.json()
}
