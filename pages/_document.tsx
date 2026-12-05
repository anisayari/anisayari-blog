import { Head, Html, Main, NextScript } from 'next/document'
import { language } from '@/lib/config'

export default function Document() {
  return (
    <Html lang={language}>
      <Head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="manifest" href="/manifest.json" />
      </Head>
      <body><Main /><NextScript /></body>
    </Html>
  )
}
