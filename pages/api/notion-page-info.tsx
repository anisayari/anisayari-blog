import type { NextApiRequest, NextApiResponse } from 'next'
import { pageInfo } from '@/lib/notion'
import { pageKey } from '@/lib/public-pages.mjs'

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } }

export default async function handle(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).end()
  }
  const id = pageKey(req.method === 'POST' ? req.body?.pageId : req.query.id)
  if (!id) return res.status(400).end()
  try {
    const info = await pageInfo(id)
    if (!info) return res.status(404).end()
    return res.status(200).json(info)
  } catch {
    return res.status(503).end()
  }
}
