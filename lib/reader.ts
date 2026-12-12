import type { GetServerSideProps, GetServerSidePropsContext } from 'next'
import { getSiteMap } from './get-site-map'
import { resolveNotionPage } from './resolve-notion-page'
import type { PageProps, Params, SiteMap } from './types'

function unavailable(res: GetServerSidePropsContext['res']) {
  res.statusCode = 503
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Retry-After', '60')
}

// The public index has its own one-minute cache. If refreshing it fails,
// do not let an independent static article cache keep serving old content.
export const articleProps: GetServerSideProps<PageProps, Params> = async ({ params, res }) => {
  res.setHeader('Cache-Control', 'private, no-store')
  try {
    const page = params?.pageId ? await resolveNotionPage(params.pageId) : null
    if (!page) return { notFound: true }
    return { props: page }
  } catch {
    unavailable(res)
    return { props: { error: { statusCode: 503 } } }
  }
}

export async function serveXml(
  { req, res }: GetServerSidePropsContext,
  render: (index: SiteMap) => string
) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.setHeader('Allow', 'GET, HEAD')
    res.end()
    return { props: {} }
  }

  try {
    const body = render(await getSiteMap())
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
    res.setHeader('Content-Type', 'text/xml; charset=utf-8')
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    unavailable(res)
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end(req.method === 'HEAD' ? undefined : 'Lecture momentanément indisponible.')
  }
  return { props: {} }
}
