import {
  subscribe as subscribeFavorites,
  loadFavorites,
  addFavorite,
  removeFavorite,
  isFavorite,
} from './lib/favorites-store.js'

const CURRENCY_SYMBOLS = { usd: '$', eur: '€', gbp: '£' }
const CURRENCIES = ['usd', 'eur', 'gbp']
const INTERVALS = [
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 300, label: '5m' },
]
const SORT_KEYS = [
  'market_cap_rank',
  'current_price',
  'price_change_percentage_24h',
  'price_change_percentage_7d_in_currency',
  'total_volume',
]

function formatNumber(n, currency) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits: n < 1 ? 6 : 2,
  }).format(n)
}

function formatCompact(n, currency) {
  const symbol = CURRENCY_SYMBOLS[currency]
  if (n >= 1e12) return `${symbol}${(n / 1e12).toFixed(2)}T`
  if (n >= 1e9) return `${symbol}${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${symbol}${(n / 1e6).toFixed(2)}M`
  return formatNumber(n, currency)
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function fetchCoins(currency) {
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/markets?vs_currency=${currency}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=7d`
  )

  if (!res.ok) {
    let serverMessage = ''
    try {
      const body = await res.text()
      const json = JSON.parse(body)
      serverMessage =
        json.error || json.message || json.status?.error_message || body.slice(0, 200)
    } catch {
      // body wasn't JSON
    }

    const error =
      res.status === 429
        ? {
            label: 'Rate Limit',
            code: `HTTP ${res.status} — Too Many Requests`,
            detail:
              serverMessage ||
              'CoinGecko free tier allows ~30 req/min. Wait a moment before retrying.',
          }
        : res.status === 403
          ? {
              label: 'Access Denied',
              code: `HTTP ${res.status} — Forbidden`,
              detail:
                serverMessage ||
                'Request blocked by CoinGecko. Check IP restrictions or CORS.',
            }
          : res.status >= 500
            ? {
                label: 'Server Error',
                code: `HTTP ${res.status} — ${res.statusText}`,
                detail:
                  serverMessage ||
                  'CoinGecko is experiencing issues. Check status.coingecko.com.',
              }
            : res.status >= 400
              ? {
                  label: 'Client Error',
                  code: `HTTP ${res.status} — ${res.statusText}`,
                  detail:
                    serverMessage ||
                    'Bad request or invalid parameters sent to CoinGecko API.',
                }
              : {
                  label: 'Request Failed',
                  code: `HTTP ${res.status} — ${res.statusText}`,
                  detail:
                    serverMessage || 'Unexpected response from CoinGecko API.',
                }

    throw error
  }

  return res.json()
}

function renderSparkline(prices) {
  if (!prices || prices.length === 0) return ''
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const range = max - min || 1
  const width = 120
  const height = 32

  const points = prices
    .map((p, i) => {
      const x = (i / (prices.length - 1)) * width
      const y = height - ((p - min) / range) * height
      return `${x},${y}`
    })
    .join(' ')

  const isUp = prices[prices.length - 1] >= prices[0]
  const color = isUp ? '#22c55e' : '#ef4444'

  return `<svg width="${width}" height="${height}" class="inline-block">
      <polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.5" />
    </svg>`
}

function renderPriceBar(low, high, current) {
  const range = high - low || 1
  const position = Math.min(Math.max(((current - low) / range) * 100, 0), 100)

  return `<div class="w-full">
      <div class="flex justify-between text-xs text-gray-400 mb-1">
        <span>L</span><span>H</span>
      </div>
      <div class="relative h-1.5 rounded-full bg-gray-200 dark:bg-gray-700">
        <div class="absolute h-1.5 rounded-full bg-gradient-to-r from-red-400 via-yellow-400 to-green-400" style="width: 100%"></div>
        <div class="absolute top-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-gray-800 dark:border-white" style="left: ${position}%; transform: translate(-50%, -50%);"></div>
      </div>
    </div>`
}

function sortIconHtml(column, sortKey, sortAsc) {
  if (sortKey !== column) return '<span class="text-gray-400 ml-1">↕</span>'
  return `<span class="ml-1">${sortAsc ? '↑' : '↓'}</span>`
}

function renderTableHeader(state) {
  const sortable = (key, label, align = 'left') => `
    <th class="px-4 py-3 font-medium cursor-pointer hover:text-gray-900 dark:hover:text-white whitespace-nowrap ${align === 'right' ? 'text-right' : ''}" data-sort="${key}">
      ${label} ${sortIconHtml(key, state.sortKey, state.sortAsc)}
    </th>`

  return `<tr class="bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-left">
      <th class="px-4 py-3 font-medium w-10"></th>
      ${sortable('market_cap_rank', '# Rank')}
      <th class="px-4 py-3 font-medium">Coin</th>
      ${sortable('current_price', 'Price', 'right')}
      ${sortable('price_change_percentage_24h', '24h %', 'right')}
      ${sortable('price_change_percentage_7d_in_currency', '7d %', 'right')}
      ${sortable('total_volume', 'Volume', 'right')}
      <th class="px-4 py-3 font-medium text-center whitespace-nowrap">24h Range</th>
      <th class="px-4 py-3 font-medium text-center whitespace-nowrap">7d Chart</th>
    </tr>`
}

function renderFavoriteCell(coin, pending) {
  const fav = isFavorite(coin.id)
  const colorClass = fav
    ? 'text-yellow-500 hover:text-yellow-600'
    : 'text-gray-300 hover:text-yellow-500 dark:text-gray-600 dark:hover:text-yellow-500'
  const disabled = pending ? 'disabled' : ''
  const label = fav
    ? `Remove ${coin.name} from favorites`
    : `Add ${coin.name} to favorites`
  return `<td class="px-4 py-3">
      <button data-toggle-favorite="${escapeHtml(coin.id)}" ${disabled}
        class="p-1 rounded transition-colors ${colorClass}"
        aria-label="${escapeHtml(label)}">
        <svg class="w-5 h-5" fill="${fav ? 'currentColor' : 'none'}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
      </button>
    </td>`
}

function renderRow(coin, state) {
  const selected = state.selectedCoin === coin.id
  const p24 = coin.price_change_percentage_24h ?? 0
  const p7 = coin.price_change_percentage_7d_in_currency ?? 0
  const color24 = p24 >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
  const color7 = p7 >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'

  return `<tr data-coin="${escapeHtml(coin.id)}" class="border-t border-gray-100 dark:border-gray-800 cursor-pointer transition-colors ${
    selected
      ? 'bg-indigo-50 dark:bg-indigo-900/20'
      : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
  }">
      ${renderFavoriteCell(coin, state.favoritePending)}
      <td class="px-4 py-3 text-gray-500 dark:text-gray-400 font-mono">${coin.market_cap_rank}</td>
      <td class="px-4 py-3">
        <div class="flex items-center gap-2">
          <img src="${escapeHtml(coin.image)}" alt="${escapeHtml(coin.name)}" width="24" height="24" class="rounded-full" />
          <span class="font-medium text-gray-900 dark:text-white">${escapeHtml(coin.name)}</span>
          <span class="text-gray-400 uppercase text-xs">${escapeHtml(coin.symbol)}</span>
        </div>
      </td>
      <td class="px-4 py-3 text-right font-mono text-gray-900 dark:text-white">${formatNumber(coin.current_price, state.currency)}</td>
      <td class="px-4 py-3 text-right font-mono ${color24}">${p24 >= 0 ? '+' : ''}${p24.toFixed(2)}%</td>
      <td class="px-4 py-3 text-right font-mono ${color7}">${p7 >= 0 ? '+' : ''}${p7.toFixed(2)}%</td>
      <td class="px-4 py-3 text-right font-mono text-gray-700 dark:text-gray-300">${formatCompact(coin.total_volume, state.currency)}</td>
      <td class="px-4 py-3"><div class="w-28 mx-auto">${renderPriceBar(coin.low_24h, coin.high_24h, coin.current_price)}</div></td>
      <td class="px-4 py-3 text-center">${renderSparkline(coin.sparkline_in_7d?.price ?? [])}</td>
    </tr>`
}

function renderSkeletonRows() {
  return Array.from({ length: 10 })
    .map(
      () => `<tr class="border-t border-gray-100 dark:border-gray-800 animate-pulse">
        <td class="px-4 py-4" colspan="9">
          <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full"></div>
        </td>
      </tr>`
    )
    .join('')
}

function renderControls(state) {
  const lastUpdated = state.dataUpdatedAt ? new Date(state.dataUpdatedAt) : null
  const loading = state.isLoading || state.isFetching

  const currencyButtons = CURRENCIES.map(
    (c) => `<button data-currency="${c}" class="px-3 py-1.5 text-sm font-medium transition-colors ${
      state.currency === c
        ? 'bg-indigo-600 text-white'
        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
    }">${CURRENCY_SYMBOLS[c]} ${c.toUpperCase()}</button>`
  ).join('')

  const intervalButtons = INTERVALS.map(
    (opt) => `<button data-interval="${opt.value}" class="px-3 py-1.5 text-sm font-medium transition-colors ${
      state.refreshInterval === opt.value
        ? 'bg-indigo-600 text-white'
        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
    }">${opt.label}</button>`
  ).join('')

  const countdownSvg =
    state.autoRefresh && state.countdown > 0
      ? `<div class="flex items-center gap-1.5">
          <svg class="h-4 w-4 -rotate-90" viewBox="0 0 20 20">
            <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2" class="text-gray-200 dark:text-gray-700" />
            <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"
              stroke-dasharray="${2 * Math.PI * 8}"
              stroke-dashoffset="${2 * Math.PI * 8 * (1 - state.countdown / state.refreshInterval)}"
              stroke-linecap="round"
              class="text-indigo-600 transition-all duration-1000 ease-linear" />
          </svg>
          <span class="text-sm tabular-nums text-gray-500 dark:text-gray-400">${state.countdown}s</span>
        </div>`
      : ''

  return `<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
      <div>
        <h2 class="text-2xl font-bold text-gray-900 dark:text-white">Top 10 Cryptocurrencies</h2>
        ${lastUpdated ? `<p class="text-sm text-gray-500 dark:text-gray-400 mt-1">Updated ${lastUpdated.toLocaleTimeString()}</p>` : ''}
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex rounded-lg overflow-hidden border border-gray-300 dark:border-gray-600">${currencyButtons}</div>
        <div class="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
        <button role="switch" aria-checked="${state.autoRefresh}" data-action="toggle-auto"
          class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${state.autoRefresh ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}">
          <span class="inline-block h-4 w-4 rounded-full bg-white transition-transform ${state.autoRefresh ? 'translate-x-6' : 'translate-x-1'}"></span>
        </button>
        <div class="flex rounded-lg overflow-hidden border border-gray-300 dark:border-gray-600 transition-opacity ${state.autoRefresh ? '' : 'opacity-40 pointer-events-none'}">${intervalButtons}</div>
        ${countdownSvg}
        <div class="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
        <button data-action="refresh" ${loading ? 'disabled' : ''}
          class="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors">
          ${loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>
    </div>`
}

function renderDetail(state) {
  const coin = state.coins.find((c) => c.id === state.selectedCoin)
  if (!coin) return ''

  const stat = (label, value) => `<div class="p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
      <p class="text-xs text-gray-500 dark:text-gray-400 mb-1">${escapeHtml(label)}</p>
      <p class="text-sm font-semibold text-gray-900 dark:text-white">${escapeHtml(value)}</p>
    </div>`

  return `<div class="mt-4 p-6 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm">
      <div class="flex items-center gap-3 mb-4">
        <img src="${escapeHtml(coin.image)}" alt="${escapeHtml(coin.name)}" width="40" height="40" class="rounded-full" />
        <div>
          <h3 class="text-lg font-bold text-gray-900 dark:text-white">
            ${escapeHtml(coin.name)}
            <span class="ml-2 text-sm font-normal text-gray-400 uppercase">${escapeHtml(coin.symbol)}</span>
          </h3>
          <p class="text-sm text-gray-500">Rank #${coin.market_cap_rank}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        ${stat('Price', formatNumber(coin.current_price, state.currency))}
        ${stat('Market Cap', formatCompact(coin.market_cap, state.currency))}
        ${stat('24h Volume', formatCompact(coin.total_volume, state.currency))}
        ${stat('24h High / Low', `${formatNumber(coin.high_24h, state.currency)} / ${formatNumber(coin.low_24h, state.currency)}`)}
      </div>
    </div>`
}

function renderToasts(state) {
  if (state.toasts.length === 0) return ''
  const toastItems = state.toasts
    .map((toast) => {
      const isError = toast.type === 'error'
      const wrap = isError
        ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800'
        : 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800'
      const labelColor = isError
        ? 'text-red-600 dark:text-red-400'
        : 'text-blue-600 dark:text-blue-400'
      const codeColor = isError
        ? 'text-red-500 dark:text-red-300'
        : 'text-blue-500 dark:text-blue-300'
      const detailColor = isError
        ? 'text-red-800 dark:text-red-200'
        : 'text-blue-800 dark:text-blue-200'
      return `<div class="rounded-lg shadow-lg border animate-slide-in overflow-hidden ${wrap}">
          <div class="flex items-center justify-between px-4 pt-3 pb-1">
            <span class="text-xs font-bold uppercase tracking-wide ${labelColor}">${escapeHtml(toast.label)}</span>
            <button data-dismiss="${toast.id}" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-lg leading-none">×</button>
          </div>
          <div class="px-4 pb-3">
            <p class="text-xs font-mono mb-1 ${codeColor}">${escapeHtml(toast.code)}</p>
            <p class="text-sm ${detailColor}">${escapeHtml(toast.detail)}</p>
          </div>
        </div>`
    })
    .join('')

  return `<div class="fixed bottom-4 right-4 z-50 flex flex-col gap-3 w-96">${toastItems}</div>`
}

function sortedCoins(state) {
  return [...state.coins].sort((a, b) => {
    const aVal = a[state.sortKey] ?? 0
    const bVal = b[state.sortKey] ?? 0
    return state.sortAsc ? (aVal > bVal ? 1 : -1) : aVal < bVal ? 1 : -1
  })
}

function renderAll(root, state) {
  const rows =
    state.isLoading && state.coins.length === 0
      ? renderSkeletonRows()
      : sortedCoins(state).map((coin) => renderRow(coin, state)).join('')

  root.innerHTML = `<div class="w-full max-w-6xl mx-auto">
      ${renderControls(state)}
      <div class="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-gray-900 shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>${renderTableHeader(state)}</thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
      ${renderDetail(state)}
      <p class="text-xs text-gray-400 dark:text-gray-500 mt-4 text-center">
        Data from CoinGecko free API. Prices may be delayed.
      </p>
      ${renderToasts(state)}
    </div>`
}

export function initCryptoDashboard(root) {
  const state = {
    coins: [],
    currency: 'usd',
    sortKey: 'market_cap_rank',
    sortAsc: true,
    selectedCoin: null,
    autoRefresh: false,
    refreshInterval: 30,
    countdown: 0,
    isLoading: true,
    isFetching: false,
    dataUpdatedAt: 0,
    toasts: [],
    favoritePending: false,
  }

  let toastCounter = 0
  let countdownTimer = null
  let autoRefreshTimer = null
  let currentFetchId = 0
  subscribeFavorites(() => render())

  function render() {
    renderAll(root, state)
  }

  function addToast({ label, code, detail, type = 'error' }) {
    const id = ++toastCounter
    state.toasts = [...state.toasts, { id, label, code, detail, type }]
    render()
    setTimeout(() => {
      state.toasts = state.toasts.filter((t) => t.id !== id)
      render()
    }, 8000)
  }

  function dismissToast(id) {
    state.toasts = state.toasts.filter((t) => t.id !== id)
    render()
  }

  async function load() {
    const fetchId = ++currentFetchId
    state.isFetching = true
    render()
    try {
      const coins = await fetchCoins(state.currency)
      if (fetchId !== currentFetchId) return
      state.coins = coins
      state.dataUpdatedAt = Date.now()
      state.isLoading = false
      if (state.autoRefresh) state.countdown = state.refreshInterval
    } catch (err) {
      if (fetchId !== currentFetchId) return
      if (err && typeof err === 'object' && 'label' in err) {
        addToast(err)
      } else if (err instanceof TypeError && err.message === 'Failed to fetch') {
        addToast({
          label: 'Network Error',
          code: 'ERR_NETWORK',
          detail:
            'Could not reach CoinGecko. Check your internet connection or ad blockers.',
        })
      } else {
        addToast({
          label: 'Fetch Error',
          code: err instanceof Error ? err.name : 'UNKNOWN',
          detail:
            err instanceof Error ? err.message : 'An unexpected error occurred.',
        })
      }
    } finally {
      if (fetchId === currentFetchId) {
        state.isFetching = false
        render()
      }
    }
  }

  function startAutoRefresh() {
    stopAutoRefresh()
    state.countdown = state.refreshInterval
    autoRefreshTimer = setInterval(load, state.refreshInterval * 1000)
    countdownTimer = setInterval(() => {
      state.countdown = state.countdown <= 1 ? state.refreshInterval : state.countdown - 1
      render()
    }, 1000)
  }

  function stopAutoRefresh() {
    if (autoRefreshTimer) {
      clearInterval(autoRefreshTimer)
      autoRefreshTimer = null
    }
    if (countdownTimer) {
      clearInterval(countdownTimer)
      countdownTimer = null
    }
    state.countdown = 0
  }

  root.addEventListener('click', async (e) => {
    const favBtn = e.target.closest('[data-toggle-favorite]')
    if (favBtn) {
      e.stopPropagation()
      if (state.favoritePending) return
      const coinId = favBtn.dataset.toggleFavorite
      const coin = state.coins.find((c) => c.id === coinId)
      if (!coin) return
      state.favoritePending = true
      render()
      try {
        if (isFavorite(coinId)) {
          await removeFavorite(coinId)
        } else {
          await addFavorite({
            coin_id: coin.id,
            coin_name: coin.name,
            coin_symbol: coin.symbol,
            coin_image: coin.image,
          })
        }
      } catch (err) {
        addToast({
          label: 'Favorites Error',
          code: err instanceof Error ? err.name : 'UNKNOWN',
          detail: err instanceof Error ? err.message : 'Failed to update favorites.',
        })
      } finally {
        state.favoritePending = false
        render()
      }
      return
    }

    const target = e.target.closest('[data-currency], [data-interval], [data-action], [data-sort], [data-coin], [data-dismiss]')
    if (!target) return

    if (target.dataset.currency) {
      const c = target.dataset.currency
      if (c !== state.currency) {
        state.currency = c
        render()
        load()
      }
      return
    }

    if (target.dataset.interval) {
      const next = Number(target.dataset.interval)
      if (next !== state.refreshInterval) {
        state.refreshInterval = next
        if (state.autoRefresh) startAutoRefresh()
        render()
      }
      return
    }

    if (target.dataset.action === 'toggle-auto') {
      state.autoRefresh = !state.autoRefresh
      if (state.autoRefresh) startAutoRefresh()
      else stopAutoRefresh()
      render()
      return
    }

    if (target.dataset.action === 'refresh') {
      load()
      return
    }

    if (target.dataset.sort) {
      const key = target.dataset.sort
      if (!SORT_KEYS.includes(key)) return
      if (state.sortKey === key) {
        state.sortAsc = !state.sortAsc
      } else {
        state.sortKey = key
        state.sortAsc = key === 'market_cap_rank'
      }
      render()
      return
    }

    if (target.dataset.dismiss) {
      dismissToast(Number(target.dataset.dismiss))
      return
    }

    if (target.dataset.coin) {
      const id = target.dataset.coin
      state.selectedCoin = state.selectedCoin === id ? null : id
      render()
    }
  })

  render()
  load()
  loadFavorites()
}
