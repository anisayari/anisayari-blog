import type { GetStaticProps } from 'next'
import { NotionPage } from '@/components/NotionPage'
import { resolveNotionPage } from '@/lib/resolve-notion-page'
import { getSiteMap } from '@/lib/get-site-map'
import type { PageProps, Params } from '@/lib/types'

export const getStaticProps: GetStaticProps<PageProps, Params> = async ({ params }) => {
  const page = await resolveNotionPage(params.pageId)
  return page ? { props: page, revalidate: 60 } : { notFound: true, revalidate: 60 }
}

export async function getStaticPaths() {
  const index = await getSiteMap().catch(() => null)
  return {
    paths: Object.keys(index?.canonicalPageMap ?? {}).map(pageId => ({ params: { pageId } })),
    fallback: 'blocking'
  }
}

export default NotionPage
