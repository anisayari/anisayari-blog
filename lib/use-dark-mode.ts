import { useSyncExternalStore } from 'react'

function subscribe(change: () => void) {
  const scheme = window.matchMedia('(prefers-color-scheme: dark)')
  window.addEventListener('storage', change)
  window.addEventListener('blog-theme', change)
  scheme.addEventListener('change', change)
  return () => {
    window.removeEventListener('storage', change)
    window.removeEventListener('blog-theme', change)
    scheme.removeEventListener('change', change)
  }
}

let fallback: boolean | undefined
function read() {
  if (fallback !== undefined) return fallback
  try {
    const stored = window.localStorage.getItem('darkMode')
    if (stored === 'true' || stored === 'false') return stored === 'true'
  } catch {}
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function toggleDarkMode() {
  const next = !read()
  try {
    window.localStorage.setItem('darkMode', String(next))
    fallback = undefined
  } catch {
    fallback = next
  }
  window.dispatchEvent(new Event('blog-theme'))
}

export function useDarkMode() {
  return { isDarkMode: useSyncExternalStore(subscribe, read, () => false), toggleDarkMode }
}
