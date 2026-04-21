import { apiUrl, escapeHtml } from '../lib/api.js'

const VISITOR_ID_KEY = 'crypto_dashboard_visitor_id'

function getVisitorId() {
  try {
    return localStorage.getItem(VISITOR_ID_KEY)
  } catch {
    return null
  }
}

function setVisitorId(id) {
  try {
    localStorage.setItem(VISITOR_ID_KEY, id)
  } catch {
    // ignore
  }
}

async function fetchPageViews() {
  const res = await fetch(apiUrl('/api/pageviews'))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error(data.error)
  return { totalViews: data.totalViews, uniqueVisitors: data.uniqueVisitors }
}

async function trackPageView(visitorId) {
  const res = await fetch(apiUrl('/api/pageviews'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visitorId }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function loadingHtml(compact) {
  const size = compact ? 'h-10 flex-1' : 'h-16 w-32'
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 ${compact ? 'p-3' : 'p-6'}">
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 ${compact ? 'text-sm mb-2' : 'text-lg mb-4'}">
        <span>Page Views</span>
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
        <span>Page Views</span>
      </h3>
      <p class="text-red-600 dark:text-red-400 ${compact ? 'text-xs' : 'text-sm'}">${escapeHtml(message)}</p>
    </div>`
}

function compactHtml(data) {
  const total = (data?.totalViews || 0).toLocaleString()
  const unique = (data?.uniqueVisitors || 0).toLocaleString()
  return `<div class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
      <h3 class="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
        <span>Page Views</span>
        <span class="text-xs font-normal text-gray-400">(KV)</span>
      </h3>
      <div class="flex gap-2">
        <div class="text-center p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded flex-1">
          <p class="text-lg font-bold text-indigo-600 dark:text-indigo-400">${total}</p>
          <p class="text-xs text-gray-500">Views</p>
        </div>
        <div class="text-center p-2 bg-green-50 dark:bg-green-900/30 rounded flex-1">
          <p class="text-lg font-bold text-green-600 dark:text-green-400">${unique}</p>
          <p class="text-xs text-gray-500">Unique</p>
        </div>
      </div>
    </div>`
}

function fullHtml(data) {
  const total = (data?.totalViews || 0).toLocaleString()
  const unique = (data?.uniqueVisitors || 0).toLocaleString()
  return `<div class="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <h3 class="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
        <span>Page Views</span>
      </h3>
      <div class="flex gap-6">
        <div class="text-center p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex-1">
          <p class="text-3xl font-bold text-indigo-600 dark:text-indigo-400">${total}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">Total Views</p>
        </div>
        <div class="text-center p-4 bg-green-50 dark:bg-green-900/30 rounded-lg flex-1">
          <p class="text-3xl font-bold text-green-600 dark:text-green-400">${unique}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">Unique Visitors</p>
        </div>
      </div>
      <p class="text-xs text-gray-400 dark:text-gray-500 mt-4">Stored in Cloudflare KV (SESSIONS namespace)</p>
    </div>`
}

export function initPageViewsSection(root, { compact = false } = {}) {
  let state = { data: null, loading: true, error: null }

  function render() {
    if (state.loading) {
      root.innerHTML = loadingHtml(compact)
      return
    }
    if (state.error) {
      root.innerHTML = errorHtml(state.error, compact)
      return
    }
    root.innerHTML = compact ? compactHtml(state.data) : fullHtml(state.data)
  }

  async function load() {
    try {
      const data = await fetchPageViews()
      state = { data, loading: false, error: null }
    } catch (e) {
      state = { data: null, loading: false, error: e instanceof Error ? e.message : 'Failed' }
    }
    render()
  }

  async function track() {
    try {
      const result = await trackPageView(getVisitorId())
      if (result.visitorId) setVisitorId(result.visitorId)
      await load()
    } catch {
      await load()
    }
  }

  render()
  track()
}
