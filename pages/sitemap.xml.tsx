import type { GetServerSideProps } from 'next'

import { host } from '@/lib/config'
import { serveXml } from '@/lib/reader'
import type { SiteMap } from '@/lib/types'

export const getServerSideProps: GetServerSideProps = context => serveXml(context, createSitemap)

const createSitemap = (siteMap: SiteMap) =>
  `<?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url><loc>${host}/</loc></url>
    ${Object.keys(siteMap.canonicalPageMap)
      .map((canonicalPagePath) =>
        `
          <url>
            <loc>${host}/${encodeURIComponent(canonicalPagePath)}</loc>
          </url>
        `.trim()
      )
      .join('')}
  </urlset>
`

export default function Sitemap() { return null }
