export function setupReferences(view) {
  const wideLayout = view.matchMedia('(width > 43rem)')
  const groups = Array.from(view.document.querySelectorAll('.colophon-copy .margin-column'), (aside) => ({
    aside,
    notes: Array.from(aside.querySelectorAll('.rail-reference'), (note) => ({
      note,
      marker: view.document.querySelector(`.cited-text a[href="#${note.querySelector('[id]').id}"]`),
    })),
  }))

  function alignReferences() {
    for (const { aside, notes } of groups) {
      aside.toggleAttribute('data-aligned', wideLayout.matches)
      if (!wideLayout.matches) continue

      const top = aside.getBoundingClientRect().top
      let height = 0
      for (const { note, marker } of notes) {
        const offset = Math.max(height, marker.getBoundingClientRect().top - top)
        note.style.setProperty('--note-offset', `${offset}px`)
        height = offset + note.getBoundingClientRect().height + 4
      }
      aside.style.setProperty('--reference-height', `${height}px`)
    }
  }

  let frame
  function scheduleAlignment() {
    view.cancelAnimationFrame(frame)
    frame = view.requestAnimationFrame(alignReferences)
  }

  const observer = new view.ResizeObserver(scheduleAlignment)
  for (const { aside, notes } of groups) {
    observer.observe(aside.previousElementSibling)
    for (const { note } of notes) observer.observe(note)
  }

  view.addEventListener('resize', scheduleAlignment)
  view.document.fonts.ready.then(scheduleAlignment)
  scheduleAlignment()
  return () => {
    observer.disconnect()
    view.removeEventListener('resize', scheduleAlignment)
    view.cancelAnimationFrame(frame)
  }
}

if (document.querySelector('.colophon-copy')) setupReferences(window)
