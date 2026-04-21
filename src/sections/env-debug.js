import { apiUrl, escapeHtml } from '../lib/api.js'

async function fetchBackendEnv() {
  const res = await fetch(apiUrl('/api/env-debug'))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function frontendEnvNames() {
  return Object.keys(import.meta.env || {})
    .filter(
      (name) =>
        name.startsWith('VITE_') ||
        ['MODE', 'DEV', 'PROD', 'SSR', 'BASE_URL'].includes(name)
    )
    .sort()
}

function loadingHtml(compact) {
  const size = compact ? 'h-10 flex-1' : 'h-16 flex-1'
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-2' : 'text-lg mb-4'}">
        <span>Env Debug</span>
      </h3>
      <div class="animate-pulse flex gap-3">
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${size}"></div>
        <div class="bg-gray-200 dark:bg-gray-700 rounded ${size}"></div>
      </div>
    </div>`
}

function errorHtml(message, compact) {
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-red-200 dark:border-red-800 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-1' : 'text-lg mb-2'}">
        <span>Env Debug</span>
      </h3>
      <p class="text-red-600 dark:text-red-400 ${compact ? 'text-xs' : 'text-sm'}">${escapeHtml(message)}</p>
    </div>`
}

function renderNameChips(names, colorClass) {
  if (!names || names.length === 0) {
    return '<span class="text-xs text-gray-400 italic">None available</span>'
  }
  return names
    .map(
      (name) =>
        `<span class="text-xs px-1.5 py-0.5 ${colorClass} rounded font-mono">${escapeHtml(name)}</span>`
    )
    .join('')
}

function compactHtml(frontend, backend, expanded) {
  const backendCount = backend?.filtered || 0
  const hiddenNote = backend && backend.hidden > 0
    ? `<span class="text-gray-400 font-normal"> - ${backend.hidden} hidden</span>`
    : ''

  const expandedBlock = expanded
    ? `<div class="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 space-y-3">
        <div>
          <h4 class="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">Frontend (${frontend.length})</h4>
          <div class="flex flex-wrap gap-1">${renderNameChips(frontend, 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300')}</div>
        </div>
        <div>
          <h4 class="text-xs font-semibold text-purple-600 dark:text-purple-400 mb-1">Backend (${backendCount})${hiddenNote}</h4>
          <div class="flex flex-wrap gap-1 max-h-32 overflow-y-auto">${renderNameChips(backend?.envVarNames || [], 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300')}</div>
        </div>
      </div>`
    : ''

  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
      <button data-action="toggle-expand" class="w-full text-left">
        <h3 class="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center justify-between">
          <span class="flex items-center gap-2">
            Env Debug
            <span class="text-xs font-normal text-gray-400">(Names Only)</span>
          </span>
          <svg class="w-4 h-4 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
        </h3>
      </button>
      <div class="flex gap-2">
        <div class="text-center p-2 bg-blue-50 dark:bg-blue-900/30 rounded flex-1">
          <p class="text-lg font-bold text-blue-600 dark:text-blue-400">${frontend.length}</p>
          <p class="text-xs text-gray-500">Frontend</p>
        </div>
        <div class="text-center p-2 bg-purple-50 dark:bg-purple-900/30 rounded flex-1">
          <p class="text-lg font-bold text-purple-600 dark:text-purple-400">${backendCount}</p>
          <p class="text-xs text-gray-500">Backend</p>
        </div>
      </div>
      ${expandedBlock}
    </div>`
}

function fullHtml(frontend, backend) {
  const backendCount = backend?.filtered || 0
  const hiddenNote = backend && backend.hidden > 0
    ? `<span class="text-gray-400 font-normal ml-2">(${backend.hidden} sensitive vars hidden)</span>`
    : ''

  return `<div class="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <h3 class="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
        <span>Environment Variables Debug</span>
        <span class="text-xs font-normal text-gray-400">(Names Only)</span>
      </h3>
      <div class="flex gap-6 mb-6">
        <div class="text-center p-4 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex-1">
          <p class="text-3xl font-bold text-blue-600 dark:text-blue-400">${frontend.length}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">Frontend Vars</p>
        </div>
        <div class="text-center p-4 bg-purple-50 dark:bg-purple-900/30 rounded-lg flex-1">
          <p class="text-3xl font-bold text-purple-600 dark:text-purple-400">${backendCount}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">Backend Vars</p>
        </div>
      </div>
      <div class="space-y-4">
        <div>
          <h4 class="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2">Frontend Environment</h4>
          <div class="flex flex-wrap gap-2">${renderNameChips(frontend, 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300')}</div>
        </div>
        <div>
          <h4 class="text-sm font-semibold text-purple-600 dark:text-purple-400 mb-2">Backend Environment${hiddenNote}</h4>
          <div class="flex flex-wrap gap-2 max-h-48 overflow-y-auto">${renderNameChips(backend?.envVarNames || [], 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300')}</div>
        </div>
      </div>
      <p class="text-xs text-gray-400 dark:text-gray-500 mt-4">Shows env var names only (not values) for debugging. Sensitive vars (containing SECRET, KEY, TOKEN, etc.) are hidden.</p>
    </div>`
}

export function initEnvDebugSection(root, { compact = false } = {}) {
  let state = { backend: null, loading: true, error: null, expanded: false }
  const frontend = frontendEnvNames()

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
      ? compactHtml(frontend, state.backend, state.expanded)
      : fullHtml(frontend, state.backend)
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="toggle-expand"]')) {
      state.expanded = !state.expanded
      render()
    }
  })

  fetchBackendEnv()
    .then((data) => {
      state = { ...state, backend: data, loading: false, error: null }
    })
    .catch((e) => {
      state = {
        ...state,
        loading: false,
        error: e instanceof Error ? e.message : 'Failed',
      }
    })
    .finally(render)
}
