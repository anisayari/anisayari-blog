import dynamic from 'next/dynamic'
import Head from 'next/head'
import { useState } from 'react'
import { resolveNotionPage } from '@/lib/resolve-notion-page'
import type { PageProps } from '@/lib/types'
import styles from '@/styles/selection.module.css'

const NotionPage = dynamic(() => import('@/components/NotionPage').then(module => module.NotionPage))
const selection = [
  ['Defend Intelligence', 'Suivre l’actualité de l’intelligence artificielle en français.', 'https://defendintelligence.com/'],
  ['Ancien AI', 'Restaurer une photographie abîmée et retrouver les détails d’un portrait.', 'https://ancien.ai/'],
  ['Shoot IA', 'Créer des portraits professionnels à partir de ses propres photos.', 'https://shootia.fr/'],
  ['DeepLayer AI', 'Explorer les usages de l’intelligence artificielle en entreprise.', 'https://deeplayer.ai/']
]

export async function getStaticProps() {
  const page = await resolveNotionPage().catch(() => null)
  return { props: { page }, revalidate: 60 }
}

export default function Home({ page }: { page: PageProps | null }) {
  const [query, setQuery] = useState('')
  if (page) return <NotionPage {...page} />
  const results = selection.filter(([name, text]) =>
    (name + ' ' + text).toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
  return (
    <main className={styles.main}>
      <Head>
        <title>Le carnet d’Anis Ayari · Intelligence artificielle</title>
        <meta name="description" content="Actualité de l’IA, restauration de photos, portraits et applications professionnelles." />
      </Head>
      <header className={styles.header}>
        <strong>Anis Ayari</strong><a href="https://github.com/anisayari">GitHub ↗</a>
      </header>
      <p className={styles.tag}>Carnet de projets</p>
      <h1>L’IA en <em>pratique<svg viewBox="0 0 300 30" aria-hidden="true" preserveAspectRatio="none"><path d="M5 19Q158 -1 295 8L177 24" /></svg></em></h1>
      <p className={styles.intro}>Le blog est momentanément indisponible. Retrouvez mes articles sur <a href="https://defendintelligence.com/">Defend Intelligence</a> et explorez mes projets.</p>
      <form role="search" onSubmit={event => event.preventDefault()}>
        <label htmlFor="find">Filtrer les projets</label>
        <input id="find" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Portraits, actualité…" />
      </form>
      <p role="status">{results.length === 0 ? 'Aucun résultat pour cette recherche.' :
        results.length === 1 ? '1 projet' : `${results.length} projets`}</p>
      {results.length === 0 && <button type="button" onClick={() => {
        setQuery('')
        document.getElementById('find')?.focus()
      }}>Effacer la recherche</button>}
      <ul>{results.map(([name, description, href]) => (
        <li key={href}>
          <a href={href}>
            <span><strong>{name}</strong>{description}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </li>
      ))}</ul>
    </main>
  )
}
