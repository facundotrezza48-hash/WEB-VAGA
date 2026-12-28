// El HTML autónomo ya incluye las fotos. En la web se anticipa apenas el siguiente tramo.
const slots = document.querySelectorAll('template[data-scene]')
function reveal(slot) {
  slot.replaceWith(slot.content)
}
if ('IntersectionObserver' in window) {
  const watch = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const parent = entry.target
        watch.unobserve(parent)
        for (const slot of parent.querySelectorAll('template[data-scene]')) reveal(slot)
      }
    },
    { rootMargin: '180px 0px' },
  )
  for (const slot of slots) {
    watch.observe(slot.parentElement)
    slot.dataset.scene = 'observed'
  }
} else slots.forEach(reveal)
