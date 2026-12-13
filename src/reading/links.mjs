// An empty href is a link draft. Old articles can keep their original permalink.
export const isDirect = entry => entry.href !== undefined
export const hasPage = entry => !isDirect(entry) || Boolean(entry.body?.trim())

// All reading pages live at the site root, including under Pen's /site/ prefix.
export function destination(value) {
  if (typeof value !== 'string') return ''
  const href = value.trim()
  if (!href || /[\s<>"\\\u0000-\u001f\u007f]/u.test(href)) return ''
  if (/^https?:\/\/[^/?#]/i.test(href)) {
    try {
      const url = new URL(href)
      return url.hostname && !url.username && !url.password ? href : ''
    } catch {
      return ''
    }
  }
  if (!/^\.?\/(?!\/)/.test(href)) return ''
  const path = href.replace(/^\.?\//, '')
  if (path.split(/[?#]/, 1)[0].split('/').some(part => /^(?:\.|%2e){1,2}$/i.test(part))) return ''
  return './' + path
}

export function entryHref(entry) {
  return isDirect(entry) ? destination(entry.href) : './' + entry.id + '.html'
}
