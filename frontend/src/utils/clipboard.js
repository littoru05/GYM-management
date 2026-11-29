/**
 * Copy text to clipboard safely across both HTTPS (navigator.clipboard)
 * and HTTP / legacy browser contexts (execCommand fallback).
 *
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text) {
  if (!text) return false
  const value = String(text)

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      // Fallback below when Clipboard API fails (e.g. insecure origin or denied permission)
    }
  }

  if (typeof document !== 'undefined' && document.body) {
    try {
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.top = '-9999px'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      const copied = typeof document.execCommand === 'function' && document.execCommand('copy')
      document.body.removeChild(textarea)
      return Boolean(copied)
    } catch {
      return false
    }
  }

  return false
}
