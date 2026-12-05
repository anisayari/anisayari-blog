import Head from 'next/head'
import Link from 'next/link'
import type { FC } from 'react'
import type { PageProps } from '@/lib/types'
import styles from '@/styles/selection.module.css'

export const Page404: FC<PageProps> = () => (
  <main className={styles.main}>
    <Head><title>Page introuvable · Anis Ayari</title><meta name="robots" content="noindex" /></Head>
    <p className={styles.tag}>Erreur 404</p>
    <h1>Page introuvable</h1>
    <p>Cette publication est indisponible ou son adresse a changé.</p>
    <Link href="/" style={{ textDecoration: 'underline' }}>Retour au carnet</Link>
  </main>
)
