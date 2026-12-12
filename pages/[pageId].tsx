import { ErrorPage } from '@/components/ErrorPage'
import { NotionPage } from '@/components/NotionPage'
import { articleProps } from '@/lib/reader'
import type { PageProps } from '@/lib/types'

export const getServerSideProps = articleProps

export default function Article(props: PageProps) {
  return props.error ? <ErrorPage /> : <NotionPage {...props} />
}
