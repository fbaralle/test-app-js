import { apiUrl } from './api.js'

const listeners = new Set()
let favorites = []
let loading = true
let error = null
let loadedOnce = false
let inflight = null

function notify() {
  for (const fn of listeners) fn({ favorites, loading, error })
}

export function getSnapshot() {
  return { favorites, loading, error }
}

export function subscribe(fn) {
  listeners.add(fn)
  fn({ favorites, loading, error })
  return () => listeners.delete(fn)
}

export async function loadFavorites({ force = false } = {}) {
  if (inflight) return inflight
  if (loadedOnce && !force) return Promise.resolve()
  inflight = (async () => {
    loading = true
    error = null
    notify()
    try {
      const res = await fetch(apiUrl('/api/favorites'))
      if (!res.ok) throw new Error(`Failed to fetch favorites: ${res.status}`)
      const data = await res.json()
      favorites = data.favorites || []
      error = null
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    } finally {
      loading = false
      loadedOnce = true
      inflight = null
      notify()
    }
  })()
  return inflight
}

export async function addFavorite(params) {
  const res = await fetch(apiUrl('/api/favorites'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  if (!res.ok) throw new Error(`Failed to add favorite: ${res.status}`)
  await loadFavorites({ force: true })
}

export async function removeFavorite(coinId) {
  const res = await fetch(
    apiUrl(`/api/favorites?coin_id=${encodeURIComponent(coinId)}`),
    { method: 'DELETE' }
  )
  if (!res.ok) throw new Error(`Failed to remove favorite: ${res.status}`)
  await loadFavorites({ force: true })
}

export function isFavorite(coinId) {
  return favorites.some((f) => f.coin_id === coinId)
}
