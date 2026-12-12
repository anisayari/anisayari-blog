import Link from 'next/link'
import Head from 'next/head'
import styles from '@/styles/selection.module.css'

export function ErrorPage() {
  return (
    <main className={styles.main}>
      <Head><title>Lecture momentanément indisponible · Anis Ayari</title><meta name="robots" content="noindex" /></Head>
      <p className={styles.tag}>Le carnet d’Anis Ayari</p>
      <h1>Lecture interrompue</h1>
      <p>Cette page ne peut pas être affichée pour le moment.</p>
      <Link href="/" style={{ textDecoration: 'underline' }}>Retourner à l’accueil</Link>
    </main>
  )
}
