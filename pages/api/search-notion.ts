import type { NextApiRequest, NextApiResponse } from 'next'
import { search } from '@/lib/notion'
import { searchTerm } from '@/lib/public-pages.mjs'

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } }

export default async function handle(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).end()
  }
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).end()
  const term = searchTerm(req.body)
  if (term === null) return res.status(400).end()
  try {
    return res.status(200).json(await search(term))
  } catch {
    return res.status(503).json({ error: 'Recherche indisponible' })
  }
}
