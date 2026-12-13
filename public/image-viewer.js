export function setupImages(view) {
  const doc = view.document
  const pictures = [...doc.querySelectorAll('main img:not(.model-fallback):not([data-direct] img)')]
  if (!pictures.length) return
  if (!doc.querySelector('[data-viewer-style]')) {
    const sheet = doc.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href = new URL('image-viewer.css', import.meta.url).href
    sheet.dataset.viewerStyle = ''
    doc.head.append(sheet)
  }

  const dialog = doc.createElement('dialog')
  dialog.className = 'picture-viewer'
  dialog.setAttribute('aria-label', '查看全图')
  dialog.innerHTML = '<button type="button">← 返回</button><img alt="">'
  doc.body.append(dialog)
  const large = dialog.querySelector('img')
  const useHistory = view === view.top
  let source, scrollTop
  function show(img) {
    source = img
    scrollTop = view.scrollY
    large.src = img.currentSrc || img.src
    large.alt = img.alt
    dialog.showModal()
  }
  function leave() {
    if (!dialog.open) return
    dialog.close()
    source.focus({ preventScroll: true })
    view.scrollTo({ top: scrollTop, behavior: 'instant' })
    large.removeAttribute('src')
  }
  function back() {
    if (useHistory && view.history.state?.fullImage) view.history.back()
    else leave()
  }
  dialog.addEventListener('click', back)
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    back()
  })

  pictures.forEach((img, index) => {
    const link = img.closest('a')
    if (link && !img.closest('.project-cover') && link.href !== img.src) return
    const trigger = img.closest('button') || link || img
    trigger.classList.add('open-picture')
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.setAttribute('aria-label', '查看全图 ' + (img.alt || ''))
    if (trigger === img) {
      img.tabIndex = 0
      img.setAttribute('role', 'button')
      img.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          img.click()
        }
      })
    }
    trigger.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      if (useHistory) view.history.pushState({ fullImage: index + 1 }, '')
      show(img)
    })
  })

  if (useHistory) {
    const restore = () => {
      const img = pictures[view.history.state?.fullImage - 1]
      if (img && !dialog.open) show(img)
      if (!img) leave()
    }
    view.addEventListener('popstate', restore)
    restore()
  }
}

setupImages(window)

