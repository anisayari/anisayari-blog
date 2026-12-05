import type { SearchParams, SearchResults } from './types'
import { api } from './config'

export async function searchNotion({ query }: SearchParams): Promise<SearchResults> {
  const res = await fetch(api.searchNotion, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }), signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) throw new Error('Recherche indisponible')
  return res.json()
}
