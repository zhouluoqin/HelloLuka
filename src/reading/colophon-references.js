const wideLayout = window.matchMedia('(width > 43rem)')
const groups = Array.from(document.querySelectorAll('.colophon-copy .margin-column'), (aside) => ({
  aside,
  notes: Array.from(aside.querySelectorAll('.rail-reference'), (note) => ({
    note,
    phrase: document.querySelector(`[data-colophon-reference="${note.querySelector('a').id}"]`),
  })),
}))

function alignReferences() {
  for (const { aside, notes } of groups) {
    aside.toggleAttribute('data-aligned', wideLayout.matches)
    if (!wideLayout.matches) continue

    const top = aside.getBoundingClientRect().top
    let height = 0
    for (const { note, phrase } of notes) {
      const offset = phrase.getBoundingClientRect().top - top
      note.style.setProperty('--note-offset', `${offset}px`)
      height = Math.max(height, offset + note.getBoundingClientRect().height)
    }
    aside.style.setProperty('--reference-height', `${height}px`)
  }
}

let frame
function scheduleAlignment() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(alignReferences)
}

const observer = new ResizeObserver(scheduleAlignment)
for (const { aside, notes } of groups) {
  observer.observe(aside.previousElementSibling)
  for (const { note } of notes) observer.observe(note)
}

window.addEventListener('resize', scheduleAlignment)
document.fonts.ready.then(scheduleAlignment)
scheduleAlignment()
