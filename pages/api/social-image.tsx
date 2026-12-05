import type { NextApiRequest, NextApiResponse } from 'next'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pageInfo } from '@/lib/notion'
import { pageKey } from '@/lib/public-pages.mjs'

let font: Promise<Buffer> | undefined
const pending = new Map<string, Promise<Buffer>>()
const cache = new Map<string, Buffer>()

async function render(title: string, author: string) {
  const { ImageResponse } = await import('next/og')
  font ??= readFile(path.join(process.cwd(), 'public', 'fonts', 'Inter-SemiBold.ttf'))
  const data = await font
  const image = new ImageResponse(
    <div style={{ background: '#132d3d', color: 'white', padding: 82, width: '100%', height: '100%',
      display: 'flex', flexDirection: 'column', justifyContent: 'center', fontFamily: 'Inter' }}>
      <div style={{ color: '#91eac9', fontSize: 38, marginBottom: 38 }}>{author}</div>
      <div style={{ fontSize: title.length > 67 ? 48 : 68, lineHeight: 1.15 }}>{title}</div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'Inter', data, weight: 600 }] }
  )
  return Buffer.from(await image.arrayBuffer())
}

export default async function handle(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }
  const id = pageKey(req.query.id)
  if (!id) return res.status(400).end()
  try {
    const info = await pageInfo(id)
    if (!info) return res.status(404).end()
    const key = JSON.stringify([info.title, info.author])
    let png = cache.get(key)
    if (!png) {
      if (!pending.has(key)) {
        if (pending.size >= 3) return res.status(503).end()
        pending.set(key, render(info.title, info.author).finally(() => pending.delete(key)))
      }
      png = await pending.get(key)
      if (cache.size >= 32) cache.delete(cache.keys().next().value)
      cache.set(key, png)
    }
    res.setHeader('Content-Type', 'image/png')
    res.setHeader('Cache-Control', 'public, max-age=60')
    return res.status(200).send(png)
  } catch {
    return res.status(503).end()
  }
}
