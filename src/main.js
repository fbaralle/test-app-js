import './style.css'
import { initCryptoDashboard } from './crypto-dashboard.js'
import { initFavoritesSection } from './sections/favorites.js'
import { initFeatureFlagsSection } from './sections/flags.js'
import { initPageViewsSection } from './sections/pageviews.js'
import { initExportsSection } from './sections/exports.js'
import { initEnvDebugSection } from './sections/env-debug.js'
import { initHealthcheckToolbar } from './sections/healthcheck-toolbar.js'

initFavoritesSection(document.getElementById('favorites-section'))
initCryptoDashboard(document.getElementById('crypto-dashboard'))
initPageViewsSection(document.getElementById('page-views-section'), { compact: true })
initFeatureFlagsSection(document.getElementById('feature-flags-section'), { compact: true })
initExportsSection(document.getElementById('exports-section'), { compact: true })
initEnvDebugSection(document.getElementById('env-debug-section'), { compact: true })
initHealthcheckToolbar(document.getElementById('healthcheck-toolbar'))
