export const basePath = (import.meta.env.BASE_URL || '').replace(/\/$/, '')

export function apiUrl(path) {
  return `${basePath}${path}`
}

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
