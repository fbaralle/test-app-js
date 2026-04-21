import { apiUrl, basePath, escapeHtml } from '../lib/api.js'
import { subscribe, loadFavorites } from '../lib/favorites-store.js'

async function fetchExports() {
  const res = await fetch(apiUrl('/api/export'))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error(data.error)
  return data.exports || []
}

async function createExport(data) {
  const res = await fetch(apiUrl('/api/export'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function loadingHtml(compact) {
  const size = compact ? 'h-6' : 'h-12'
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-2' : 'text-lg mb-4'}">
        <span>R2 Exports</span>
      </h3>
      <div class="animate-pulse space-y-2">
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${size}"></div>
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${size}"></div>
      </div>
    </div>`
}

function errorHtml(message, compact) {
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-red-200 dark:border-red-800 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-1' : 'text-lg mb-2'}">
        <span>R2 Exports</span>
      </h3>
      <p class="text-red-600 dark:text-red-400 ${compact ? 'text-xs' : 'text-sm'}">${escapeHtml(message)}</p>
    </div>`
}

function compactHtml(exports, { pending, favoritesCount }) {
  const disabled = pending || favoritesCount === 0
  const list =
    exports.length === 0
      ? '<p class="text-xs text-gray-500">No exports yet</p>'
      : exports
          .slice(0, 2)
          .map((exp) => {
            const name = exp.key.replace('exports/', '')
            return `<div class="flex items-center justify-between text-xs">
              <span class="text-gray-700 dark:text-gray-300 truncate flex-1">${escapeHtml(name.slice(0, 15))}...</span>
              <span class="text-gray-400 ml-2">${formatBytes(exp.size)}</span>
            </div>`
          })
          .join('') + (exports.length > 2
            ? `<p class="text-xs text-gray-400">+${exports.length - 2} more</p>`
            : '')

  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
      <div class="flex items-center justify-between mb-2">
        <h3 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <span>Exports</span>
          <span class="text-xs font-normal text-gray-400">(R2)</span>
        </h3>
        <button data-action="export-favorites" ${disabled ? 'disabled' : ''}
          class="px-2 py-1 text-xs font-medium bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed">
          ${pending ? '...' : 'Export'}
        </button>
      </div>
      <div class="space-y-1">${list}</div>
    </div>`
}

function fullHtml(exports, { pending, favoritesCount, successId }) {
  const disabled = pending || favoritesCount === 0

  const successBanner = successId
    ? `<div class="mb-4 p-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg">
        <p class="text-sm text-green-700 dark:text-green-400">Export created: <code class="font-mono">${escapeHtml(successId)}</code></p>
      </div>`
    : ''

  const listHtml =
    exports.length === 0
      ? `<p class="text-sm text-gray-500 dark:text-gray-400">No exports yet. Click "Export Favorites" to create one.</p>`
      : `<div class="space-y-2">${exports
          .map((exp) => {
            const id = exp.key.replace('exports/', '')
            const href = `${basePath}/api/export?id=${encodeURIComponent(id)}`
            return `<div class="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-gray-900 dark:text-white truncate">${escapeHtml(id)}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">${new Date(exp.uploaded).toLocaleString()} - ${formatBytes(exp.size)}</p>
              </div>
              <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"
                class="ml-3 px-2 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">View</a>
            </div>`
          })
          .join('')}</div>`

  return `<div class="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <span>R2 Exports</span>
        </h3>
        <button data-action="export-favorites" ${disabled ? 'disabled' : ''}
          class="px-3 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
          ${pending ? 'Exporting...' : 'Export Favorites'}
        </button>
      </div>
      ${successBanner}
      ${listHtml}
      <p class="text-xs text-gray-400 dark:text-gray-500 mt-4">Stored in Cloudflare R2 (MEDIA bucket)</p>
    </div>`
}

export function initExportsSection(root, { compact = false } = {}) {
  let state = {
    exports: [],
    loading: true,
    error: null,
    pending: false,
    successId: null,
  }
  let favoritesCache = []

  function render() {
    if (state.loading) {
      root.innerHTML = loadingHtml(compact)
      return
    }
    if (state.error) {
      root.innerHTML = errorHtml(state.error, compact)
      return
    }
    const common = {
      pending: state.pending,
      favoritesCount: favoritesCache.length,
      successId: state.successId,
    }
    root.innerHTML = compact
      ? compactHtml(state.exports, common)
      : fullHtml(state.exports, common)
  }

  async function load() {
    try {
      const exports = await fetchExports()
      state = { ...state, exports, loading: false, error: null }
    } catch (e) {
      state = {
        ...state,
        loading: false,
        error: e instanceof Error ? e.message : 'Failed',
      }
    }
    render()
  }

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action="export-favorites"]')
    if (!btn) return
    if (state.pending || favoritesCache.length === 0) return

    state.pending = true
    render()
    try {
      const result = await createExport({
        type: 'favorites',
        title: 'Favorites Export',
        exportedAt: new Date().toISOString(),
        favorites: favoritesCache,
      })
      state.successId = result.id
      await load()
    } catch (err) {
      state.error = err instanceof Error ? err.message : 'Export failed'
    } finally {
      state.pending = false
      render()
    }
  })

  subscribe((snapshot) => {
    favoritesCache = snapshot.favorites
    render()
  })
  loadFavorites()
  load()
}
