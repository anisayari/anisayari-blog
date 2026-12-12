import { useEffect, useId, useRef, useState } from 'react'
import { IoSearchOutline } from '@react-icons/all-files/io5/IoSearchOutline'
import { useNotionContext } from 'react-notion-x'

import { searchNotion } from '@/lib/search-notion'
import { searchLinks } from '@/lib/search-policy.mjs'

import styles from './BlogSearch.module.css'

type Results = { links: { id: string; href: string; title: string }[]; total: number }

function SearchResults({ term, retry }: { term: string; retry: () => void }) {
  const { mapPageUrl, rootPageId } = useNotionContext()
  const [results, setResults] = useState<Results | 'error' | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const start = window.setTimeout(async () => {
      try {
        const response = await searchNotion({ query: term, ancestorId: rootPageId }, signal)
        if (!signal.aborted) setResults(searchLinks(response, mapPageUrl))
      } catch {
        if (!signal.aborted) setResults('error')
      } finally {
        window.clearTimeout(timeout)
      }
    }, 200)
    const timeout = window.setTimeout(() => {
      controller.abort()
      setResults('error')
    }, 10_200)
    return () => {
      window.clearTimeout(start)
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [term, mapPageUrl, rootPageId])

  if (!results) return <p role='status'>Recherche en cours…</p>
  if (results === 'error') {
    return (
      <div>
        <p role='alert'>La recherche est momentanément indisponible.</p>
        <button type='button' onClick={retry}>Réessayer</button>
      </div>
    )
  }
  const { links, total } = results
  if (!links.length) return <p role='status'>Aucun article trouvé. Essayez un autre mot.</p>
  return (
    <>
      <p role='status'>{total > links.length ? `${links.length} sur ` : ''}{total} {total === 1 ? 'article' : 'articles'}</p>
      <ul>
        {links.map(({ id, href, title }) => (
          <li key={id}><a href={href}>{title}</a></li>
        ))}
      </ul>
    </>
  )
}

function SearchDialog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const label = useId()
  const [query, setQuery] = useState('')
  const [attempt, setAttempt] = useState(0)
  const term = query.trim()
  useEffect(() => {
    dialog.current?.showModal()
    input.current?.focus()
  }, [])

  return (
    <dialog
      ref={dialog} aria-labelledby={label} className={styles.dialog}
      onClose={close}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close()
      }}
    >
      <div>
        <div className={styles.row}>
          <label id={label} htmlFor={label + '-query'}>Rechercher un article</label>
          <button type='button' onClick={() => dialog.current?.close()}>Fermer</button>
        </div>
        <input
          id={label + '-query'} ref={input} role='searchbox' inputMode='search'
          value={query} maxLength={100} autoComplete='off' placeholder='Un mot du titre…'
          onChange={event => setQuery(event.target.value)}
        />
        {term && <SearchResults
          key={attempt + ':' + term} term={term}
          retry={() => {
            input.current?.focus()
            setAttempt(attempt + 1)
          }}
        />}
      </div>
    </dialog>
  )
}

export function BlogSearch({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.isComposing || event.altKey || event.shiftKey || event.defaultPrevented) return
      const key = event.key.toLowerCase()
      if ((key === 'k' && (event.ctrlKey || event.metaKey)) || (key === 'p' && event.metaKey)) {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])

  return (
    <>
      <button
        type='button' aria-label='Rechercher un article' aria-haspopup='dialog'
        className={styles.trigger} onClick={() => setOpen(true)}
      >
        <IoSearchOutline aria-hidden='true' />
        {!compact && <span>Rechercher</span>}
      </button>
      {open && <SearchDialog close={() => setOpen(false)} />}
    </>
  )
}
