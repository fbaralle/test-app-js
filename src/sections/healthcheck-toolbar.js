import { apiUrl, escapeHtml } from '../lib/api.js'

const SERVICE_CONFIG = {
  d1: {
    label: 'D1 Database',
    type: 'D1',
    binding: 'DB',
    description: 'SQLite database for persistent storage',
    icon: '🗄️',
    details: {
      'Database Name': 'project-updates-db',
      'Migrations Dir': 'drizzle',
    },
  },
  kv_sessions: {
    label: 'KV Sessions',
    type: 'KV',
    binding: 'SESSIONS',
    description: 'Key-value store for session data',
    icon: '🔑',
    details: { 'Namespace ID': 'local', Purpose: 'User sessions' },
  },
  kv_flags: {
    label: 'KV Flags',
    type: 'KV',
    binding: 'FLAGS',
    description: 'Key-value store for feature flags',
    icon: '🚩',
    details: { 'Namespace ID': 'local-flags', Purpose: 'Feature flags' },
  },
  r2: {
    label: 'R2 Storage',
    type: 'R2',
    binding: 'WEBFLOW_CLOUD_MEDIA',
    description: 'Object storage for files and media',
    icon: '📦',
    details: { 'Bucket Name': 'fake', Purpose: 'Media storage' },
  },
}

const STATUS_COLORS = {
  healthy: 'text-green-400 bg-green-500/20 border-green-500/30',
  degraded: 'text-yellow-400 bg-yellow-500/20 border-yellow-500/30',
  unhealthy: 'text-red-400 bg-red-500/20 border-red-500/30',
}

function indicatorHtml(status, size = 'md') {
  const sizeClasses = { sm: 'w-2 h-2', md: 'w-3 h-3', lg: 'w-4 h-4' }
  const colors = {
    ok: 'bg-green-500 shadow-green-500/50',
    error: 'bg-red-500 shadow-red-500/50',
    loading: 'bg-yellow-500 shadow-yellow-500/50 animate-pulse',
  }
  return `<span class="inline-block rounded-full shadow-lg ${sizeClasses[size]} ${colors[status]}" aria-label="${status}"></span>`
}

function tooltipContentHtml(key, status) {
  const config = SERVICE_CONFIG[key]
  const detailRows = Object.entries(config.details)
    .map(
      ([k, v]) =>
        `<div class="flex justify-between text-xs"><span class="text-gray-500">${escapeHtml(k)}:</span><span class="text-gray-300 font-mono">${escapeHtml(v)}</span></div>`
    )
    .join('')

  const latency = status
    ? `<div class="flex justify-between text-xs"><span class="text-gray-500">Latency:</span><span class="text-gray-300">${status.latency}ms</span></div>`
    : ''
  const errorLine = status?.error
    ? `<div class="text-xs text-red-400 mt-1">Error: ${escapeHtml(status.error)}</div>`
    : ''

  return `<div class="space-y-2">
      <div class="font-semibold text-white">${escapeHtml(config.label)}</div>
      <div class="text-gray-400 text-xs">${escapeHtml(config.description)}</div>
      <div class="border-t border-gray-700 pt-2 space-y-1">
        <div class="flex justify-between text-xs"><span class="text-gray-500">Binding:</span><span class="text-gray-300 font-mono">${escapeHtml(config.binding)}</span></div>
        ${detailRows}
        ${latency}
        ${errorLine}
      </div>
    </div>`
}

function serviceCardHtml(key, status, loading) {
  const config = SERVICE_CONFIG[key]
  const currentStatus = loading ? 'loading' : status?.status || 'error'
  const bg =
    currentStatus === 'error'
      ? 'bg-red-500/10 border border-red-500/30 hover:bg-red-500/20'
      : currentStatus === 'loading'
        ? 'bg-yellow-500/10 border border-yellow-500/30'
        : 'bg-green-500/10 border border-green-500/30 hover:bg-green-500/20'

  const latencyBadge =
    status && !loading
      ? `<div class="text-xs text-gray-500">${status.latency}ms</div>`
      : ''

  return `<div class="relative group" data-service="${escapeHtml(key)}">
      <div class="flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all ${bg}">
        <div class="text-2xl">${config.icon}</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-sm font-medium text-white truncate">${escapeHtml(config.label)}</span>
            ${indicatorHtml(currentStatus, 'sm')}
          </div>
          <div class="text-xs text-gray-400 font-mono truncate">${escapeHtml(config.binding)}</div>
        </div>
        ${latencyBadge}
      </div>
      <div class="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[60] pointer-events-none">
        <div class="bg-gray-800 border border-gray-600 rounded-lg shadow-xl p-3 text-sm min-w-[200px]">${tooltipContentHtml(key, status)}</div>
        <div class="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
          <div class="border-8 border-transparent border-t-gray-800"></div>
        </div>
      </div>
    </div>`
}

function renderToolbar(state) {
  const { health, loading, error, expanded } = state
  const overallStatus = loading ? 'loading' : health?.status === 'healthy' ? 'ok' : 'error'

  const servicesOnline = health
    ? Object.values(health.services || {}).filter((s) => s.status === 'ok').length
    : 0

  const subText = loading
    ? 'Checking...'
    : error
      ? 'Connection error'
      : `${servicesOnline}/4 services online`

  const statusBadge = health
    ? `<span class="text-xs font-medium px-2 py-1 rounded-full border ${STATUS_COLORS[health.status]}">${health.status.toUpperCase()}</span>`
    : ''

  const errorBlock = error
    ? `<div class="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">${escapeHtml(error)}</div>`
    : ''

  const services = Object.keys(SERVICE_CONFIG)
    .map((key) => serviceCardHtml(key, health?.services?.[key], loading))
    .join('')

  const lastCheck = health
    ? `<div class="text-xs text-gray-500 text-center pt-2 border-t border-gray-800">Last checked: ${new Date(health.timestamp).toLocaleTimeString()}</div>`
    : ''

  const expandedBlock = expanded
    ? `<div class="px-4 pb-4 space-y-2">${errorBlock}${services}${lastCheck}</div>`
    : ''

  return `<div class="fixed bottom-4 right-4 z-50">
      <div class="bg-gray-900/95 backdrop-blur-lg border border-gray-700 rounded-xl shadow-2xl min-w-[320px] max-w-[380px]">
        <button data-action="toggle-toolbar" class="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-800/50 transition-colors">
          <div class="flex items-center gap-3">
            ${indicatorHtml(overallStatus, 'lg')}
            <div class="text-left">
              <div class="text-sm font-semibold text-white">Cloudflare Bindings</div>
              <div class="text-xs text-gray-400">${escapeHtml(subText)}</div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            ${statusBadge}
            <svg class="w-5 h-5 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </button>
        ${expandedBlock}
      </div>
    </div>`
}

export function initHealthcheckToolbar(root) {
  const state = { health: null, loading: true, error: null, expanded: true }

  function render() {
    root.innerHTML = renderToolbar(state)
  }

  async function load() {
    try {
      const res = await fetch(apiUrl('/api/binding-status'))
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      state.health = await res.json()
      state.error = null
    } catch (e) {
      state.error = e instanceof Error ? e.message : 'Failed to fetch'
    } finally {
      state.loading = false
      render()
    }
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="toggle-toolbar"]')) {
      state.expanded = !state.expanded
      render()
    }
  })

  render()
  load()
  setInterval(load, 30000)
}
