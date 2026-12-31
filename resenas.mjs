// La web recibe únicamente el texto público, el nombre visible, las estrellas
// y la fecha. Las credenciales y el archivo de origen quedan fuera del sitio.
function readReviews() {
  try {
    const rows = JSON.parse(document.querySelector('#google-reviews').textContent)
    if (Array.isArray(rows) && rows.every(r =>
      typeof r.author === 'string' && r.author.trim() && typeof r.text === 'string' &&
      Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
      new Date(r.date).toISOString().slice(0, 10) === r.date
    )) return rows
  } catch {}
  return []
}

function carousel(section, rows, demo = null) {
  const find = selector => section.querySelector(selector)
  const stage = find('.review-stage')
  const content = find('.review-content')
  const quote = find('blockquote')
  const more = find('.review-more')
  const play = find('.review-play')
  const position = find('.review-position')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const formatDate = new Intl.DateTimeFormat('es-UY', { dateStyle: 'medium', timeZone: 'UTC' })
  const multiple = rows.length > 1
  let index = 0
  let timer
  let playing = multiple && !motion.matches
  let visible = false
  let hovering = false

  function schedule() {
    clearTimeout(timer)
    play.classList.toggle('stopped', !playing)
    play.setAttribute('aria-label', playing ? 'Pausar reseñas' : 'Reproducir reseñas')
    content.setAttribute('aria-live', playing ? 'off' : 'polite')
    if (!visible || !playing || hovering || document.hidden) return
    const delay = Math.min(18000, Math.max(8500, rows[index].text.length * 65))
    timer = setTimeout(() => render(index + 1), delay)
  }

  function setPlaying(value) {
    playing = value
    schedule()
  }

  function measure() {
    if (!quote.classList.contains('expanded')) more.hidden = quote.scrollHeight <= quote.clientHeight + 1
  }

  function expand(open) {
    quote.classList.toggle('expanded', open)
    more.setAttribute('aria-expanded', String(open))
    more.textContent = open ? 'Leer menos' : 'Leer más'
    measure()
  }

  function render(current) {
    index = (current + rows.length) % rows.length
    const { author, text, rating, date } = rows[index]
    if (demo) {
      quote.textContent = text
    } else {
      const stars = find('.review-stars')
      stars.textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating)
      stars.setAttribute('aria-label', rating + ' de 5 estrellas')
      quote.textContent = text.trim() ? '“' + text + '”' : 'Valoración sin comentario'
      find('bdi').textContent = author
      find('time').dateTime = date
      find('time').textContent = formatDate.format(new Date(date))
    }
    position.textContent = [index + 1, rows.length].map(n => String(n).padStart(2, '0')).join(' / ')
    content.classList.remove('arrive')
    expand(false)
    content.classList.add('arrive')
    schedule()
  }

  function move(step) {
    setPlaying(false)
    render(index + step)
  }

  section.classList.add('with-reviews')
  find('h2').textContent = demo ? demo.querySelector('h2').textContent : 'Reseñas de Google'
  if (demo) {
    find('.review-stars').hidden = true
    find('.review-credit').textContent = demo.querySelector('strong').textContent
  }
  stage.hidden = false
  find('.review-controls').hidden = !multiple
  more.onclick = () => {
    setPlaying(false)
    expand(!quote.classList.contains('expanded'))
    if (content.getBoundingClientRect().top < document.querySelector('#top').offsetHeight)
      content.scrollIntoView({block:'start', behavior:'instant'})
  }
  window.addEventListener('resize', measure)
  document.fonts.ready.then(measure)
  render(0)
  if (!multiple) return

  section.setAttribute('aria-roledescription', 'carrusel')
  find('.review-prev').onclick = () => move(-1)
  find('.review-next').onclick = () => move(1)
  play.onclick = () => {
    if (!playing) {
      expand(false)
      hovering = false
    }
    setPlaying(!playing)
  }
  section.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    move(e.key === 'ArrowLeft' ? -1 : 1)
  })
  section.addEventListener('focusin', e => {
    if (e.target !== play) setPlaying(false)
  })
  section.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return
    hovering = true
    schedule()
  })
  section.addEventListener('pointerleave', () => {
    hovering = false
    schedule()
  })
  let start
  content.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null
    clearTimeout(timer)
  }, {passive:true})
  content.addEventListener('touchcancel', () => {
    start = null
    schedule()
  })
  content.addEventListener('touchend', e => {
    const end = e.changedTouches[0]
    if (start && end) {
      const dx = end.clientX - start.clientX
      const dy = end.clientY - start.clientY
      if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1)
    }
    start = null
    schedule()
  })
  motion.addEventListener('change', () => { if (motion.matches) setPlaying(false) })
  document.addEventListener('visibilitychange', schedule)
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.25
      schedule()
    }, {threshold:0.25}).observe(content)
  } else {
    visible = true
    schedule()
  }
}

const reviews = readReviews()
const section = document.querySelector('#opiniones')
const demo = document.querySelector('#review-demo')?.content
if (reviews.length) carousel(section, reviews)
else if (demo && document.querySelector('meta[name="robots"][content*="noindex"]')) {
  const slides = Array.from(demo.querySelectorAll('p'), p => ({text: p.textContent}))
  if (slides.length) carousel(section, slides, demo)
}
