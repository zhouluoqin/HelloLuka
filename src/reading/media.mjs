export const mediaPattern = /^[a-f0-9]{32}\.(?:jpg|png|webp|gif|avif)$/

export function mediaNames(site) {
  const names = new Set()
  for (const { body, cover, href, refs = [] } of site.entries) {
    const linkedUpload = /^\.?\/uploads\//.test(href) ? href : ''
    const sources = [body, cover, linkedUpload, ...refs.map(ref => ref.href)].join('\n')
    for (const [, name] of sources.matchAll(/\/uploads\/([a-f0-9]{32}\.(?:jpg|png|webp|gif|avif))/g)) {
      names.add(name)
    }
  }
  return names
}

