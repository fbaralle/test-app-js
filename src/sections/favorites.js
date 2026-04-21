import { escapeHtml } from '../lib/api.js'
import {
  subscribe,
  loadFavorites,
  removeFavorite,
} from '../lib/favorites-store.js'

function renderLoading() {
  return `<div class="w-full max-w-6xl mx-auto mb-8">
      <div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm p-6">
        <h2 class="text-xl font-bold text-gray-900 dark:text-white mb-4">Favorite Coins</h2>
        <div class="animate-pulse flex gap-4">
          <div class="h-20 w-32 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
          <div class="h-20 w-32 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
          <div class="h-20 w-32 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
        </div>
      </div>
    </div>`
}

function renderError(message) {
  return `<div class="w-full max-w-6xl mx-auto mb-8">
      <div class="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 shadow-sm p-6">
        <h2 class="text-xl font-bold text-gray-900 dark:text-white mb-2">Favorite Coins</h2>
        <p class="text-red-600 dark:text-red-400 text-sm">Failed to load favorites: ${escapeHtml(message)}</p>
      </div>
    </div>`
}

function renderEmpty() {
  return `<div class="w-full max-w-6xl mx-auto mb-8">
      <div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm p-6">
        <h2 class="text-xl font-bold text-gray-900 dark:text-white mb-2">Favorite Coins</h2>
        <p class="text-gray-500 dark:text-gray-400 text-sm">No favorites yet. Click the star icon on a coin to add it to your favorites.</p>
      </div>
    </div>`
}

function renderList(favorites, removing) {
  const items = favorites
    .map((fav) => {
      const name = escapeHtml(fav.coin_name || fav.coin_id)
      const symbol = fav.coin_symbol
        ? `<span class="text-xs text-gray-500 dark:text-gray-400 uppercase">${escapeHtml(fav.coin_symbol)}</span>`
        : ''
      const img = fav.coin_image
        ? `<img src="${escapeHtml(fav.coin_image)}" alt="${name}" width="32" height="32" class="rounded-full" />`
        : ''
      const disabled = removing ? 'disabled' : ''
      return `<div class="flex items-center gap-3 px-4 py-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors">
          ${img}
          <div class="flex flex-col">
            <span class="font-medium text-gray-900 dark:text-white text-sm">${name}</span>
            ${symbol}
          </div>
          <button data-remove-coin="${escapeHtml(fav.coin_id)}" ${disabled}
            class="ml-2 p-1.5 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
            aria-label="Remove ${name} from favorites">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>`
    })
    .join('')

  return `<div class="w-full max-w-6xl mx-auto mb-8">
      <div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm p-6">
        <h2 class="text-xl font-bold text-gray-900 dark:text-white mb-4">Favorite Coins</h2>
        <div class="flex flex-wrap gap-3">${items}</div>
      </div>
    </div>`
}

export function initFavoritesSection(root) {
  let removing = false

  function render(state) {
    if (state.loading && state.favorites.length === 0) {
      root.innerHTML = renderLoading()
      return
    }
    if (state.error) {
      root.innerHTML = renderError(state.error)
      return
    }
    if (state.favorites.length === 0) {
      root.innerHTML = renderEmpty()
      return
    }
    root.innerHTML = renderList(state.favorites, removing)
  }

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-coin]')
    if (!btn) return
    removing = true
    try {
      await removeFavorite(btn.dataset.removeCoin)
    } catch (err) {
      console.error(err)
    } finally {
      removing = false
    }
  })

  subscribe(render)
  loadFavorites()
}
