import type { AppProps } from 'next/app'
import 'katex/dist/katex.min.css'
import 'prismjs/themes/prism-coy.css'
import 'react-notion-x/src/styles.css'
import '@/styles/global.css'
import '@/styles/notion.css'
import '@/styles/prism-theme.css'

export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />
}
