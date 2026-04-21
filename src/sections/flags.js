import { apiUrl, escapeHtml } from '../lib/api.js'

const FLAG_LABELS = {
  dark_mode: { label: 'Dark Mode', description: 'Enable dark color scheme' },
  show_favorites: {
    label: 'Show Favorites',
    description: 'Display the favorites section',
  },
  show_exports: {
    label: 'Show Exports',
    description: 'Display the exports section',
  },
  show_page_views: {
    label: 'Show Page Views',
    description: 'Display the page views counter',
  },
  experimental_features: {
    label: 'Experimental',
    description: 'Enable experimental features',
  },
}

async function fetchFlags() {
  const res = await fetch(apiUrl('/api/flags'))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error(data.error)
  return data.flags
}

async function toggleFlagRequest(flag, value) {
  const res = await fetch(apiUrl('/api/flags'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ flag, value }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
}

function loadingHtml(compact) {
  const rows = compact ? 'h-6' : 'h-10'
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-2' : 'text-lg mb-4'}">
        <span>Feature Flags</span>
      </h3>
      <div class="animate-pulse space-y-2">
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${rows}"></div>
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${rows}"></div>
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${rows}"></div>
      </div>
    </div>`
}

function errorHtml(message, compact) {
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-red-200 dark:border-red-800 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-1' : 'text-lg mb-2'}">
        <span>Feature Flags</span>
      </h3>
      <p class="text-red-600 dark:text-red-400 ${compact ? 'text-xs' : 'text-sm'}">${escapeHtml(message)}</p>
    </div>`
}

function compactHtml(flags, pending) {
  const entries = Object.entries(flags).slice(0, 3)
  const toggles = entries
    .map(([key, value]) => {
      const label = FLAG_LABELS[key]?.label || key
      return `<div class="flex items-center justify-between">
          <span class="text-xs text-gray-700 dark:text-gray-300">${escapeHtml(label)}</span>
          <button data-toggle-flag="${escapeHtml(key)}" data-new-value="${!value}" ${pending ? 'disabled' : ''}
            class="relative inline-flex h-4 w-8 items-center rounded-full transition-colors ${value ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}">
            <span class="inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${value ? 'translate-x-4' : 'translate-x-0.5'}"></span>
          </button>
        </div>`
    })
    .join('')

  const total = Object.keys(flags).length
  const more = total > 3 ? `<p class="text-xs text-gray-400">+${total - 3} more</p>` : ''

  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
      <h3 class="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
        <span>Feature Flags</span>
        <span class="text-xs font-normal text-gray-400">(KV)</span>
      </h3>
      <div class="space-y-1.5">${toggles}${more}</div>
    </div>`
}

function fullHtml(flags, pending) {
  const rows = Object.entries(flags)
    .map(([key, value]) => {
      const config = FLAG_LABELS[key] || { label: key, description: '' }
      return `<div class="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <div>
            <p class="text-sm font-medium text-gray-900 dark:text-white">${escapeHtml(config.label)}</p>
            <p class="text-xs text-gray-500 dark:text-gray-400">${escapeHtml(config.description)}</p>
          </div>
          <button data-toggle-flag="${escapeHtml(key)}" data-new-value="${!value}" ${pending ? 'disabled' : ''}
            class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${value ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}">
            <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${value ? 'translate-x-6' : 'translate-x-1'}"></span>
          </button>
        </div>`
    })
    .join('')

  return `<div class="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <h3 class="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
        <span>Feature Flags</span>
      </h3>
      <div class="space-y-3">${rows}</div>
      <p class="text-xs text-gray-400 dark:text-gray-500 mt-4">Stored in Cloudflare KV (FLAGS namespace)</p>
    </div>`
}

export function initFeatureFlagsSection(root, { compact = false } = {}) {
  let state = { flags: null, loading: true, error: null }
  let pending = false

  function render() {
    if (state.loading) {
      root.innerHTML = loadingHtml(compact)
      return
    }
    if (state.error) {
      root.innerHTML = errorHtml(state.error, compact)
      return
    }
    root.innerHTML = compact
      ? compactHtml(state.flags || {}, pending)
      : fullHtml(state.flags || {}, pending)
  }

  async function load() {
    state.loading = true
    render()
    try {
      const flags = await fetchFlags()
      state = { flags, loading: false, error: null }
    } catch (e) {
      state = { flags: null, loading: false, error: e instanceof Error ? e.message : 'Failed' }
    }
    render()
  }

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-flag]')
    if (!btn) return
    const flag = btn.dataset.toggleFlag
    const newValue = btn.dataset.newValue === 'true'

    const previous = { ...(state.flags || {}) }
    state.flags = { ...previous, [flag]: newValue }
    pending = true
    render()

    try {
      await toggleFlagRequest(flag, newValue)
    } catch {
      state.flags = previous
    } finally {
      pending = false
      render()
      load()
    }
  })

  load()
}
