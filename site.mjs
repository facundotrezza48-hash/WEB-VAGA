import {
  categoryId,
  customerText,
  createMenu,
  openOrder,
  formatMoney,
  summary,
  missingForDelivery,
  deliveryTerms,
  allergyNotice,
  ingredientQuestion,
  nationalPhone,
} from './model.mjs'
const $ = (selector) => document.querySelector(selector)
const { catalog, local, fototeca, version, files = {} } = JSON.parse($('#data').textContent)
for (const { items } of catalog.categories) {
  for (const p of items) if (fototeca[p.id]) p.image = fototeca[p.id]
}
const menu = createMenu(catalog)
// Si falla el módulo de fotos, conservar el recorrido con carga nativa.
window.addEventListener(
  'load',
  () => {
    for (const slot of document.querySelectorAll('template[data-scene=""]'))
      slot.replaceWith(slot.content)
  },
  { once: true },
)
let storage
try {
  storage = window.sessionStorage
} catch {}
const order = openOrder(menu, version, storage)
const money = formatMoney
const asset = (file) => files[file] || 'media/' + file
const channel = 'https://wa.me/' + local.whatsapp
function node(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  Object.assign(el, props)
  el.append(...children)
  return el
}
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#' + name)
  svg.append(use)
  return node('span', { className: 'plus', ariaHidden: 'true' }, svg)
}
const text = (value, style = '') => node('p', { textContent: value, className: style })
const button = (name, action, style = 'btn') =>
  node('button', { type: 'button', className: style, onclick: action }, name)
const label = (control, name) => {
  control.setAttribute('aria-label', name)
  return control
}
const line = (...children) => node('div', { className: 'row' }, ...children)
const live = () => node('p', { role: 'status', className: 'error' })
const image = (file, alt = '') =>
  node('img', { alt, src: asset(file + '.webp'), className: 'photo' })
const external = () =>
  node('a', {
    href: 'https://www.instagram.com/' + local.instagram + '/',
    rel: 'noreferrer noopener',
    target: '_blank',
    className: 'btn outline',
    textContent: 'Abrir Instagram de VAGA',
  })
const heading = $('#title')
const modal = $('#drawer'),
  panel = $('#panel')
let returnTo = null,
  notes = '',
  corner = ''
function show(title, ...parts) {
  if (!modal.open) returnTo = document.activeElement
  const isOrder = title === 'Mi pedido'
  modal.classList.toggle('order-view', isOrder)
  heading.textContent = title
  // La firma y el cierre quedan visibles. El título acompaña al contenido al desplazarse.
  parts.splice(parts[0]?.classList?.contains('photo') ? 1 : 0, 0, heading)
  panel.replaceChildren(...parts)
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  heading.focus({ preventScroll: true })
}
$('#close').onclick = () => modal.close()
modal.addEventListener('close', () => {
  // Un cierre encolado no debe vaciar una ficha que ya volvió a abrirse.
  if (modal.open) return
  $('#close').before(heading)
  panel.replaceChildren()
  modal.classList.remove('order-view')
  // El evento close se encola. No quitarle el foco al siguiente control elegido.
  if (document.activeElement !== document.body && !modal.contains(document.activeElement)) return
  if (returnTo?.isConnected && !returnTo.hidden) returnTo.focus({ preventScroll: true })
  else $('.basket').focus({ preventScroll: true })
})
// Menú de navegación móvil. Los enlaces preceden al botón en el orden del documento.
const burger = $('#burger'),
  nav = $('#links')
function toggleNav(open, focus = false) {
  $('#top').classList.toggle('expanded', open)
  nav.classList.toggle('open', open)
  burger.setAttribute('aria-expanded', String(open))
  burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú')
  if (open) nav.querySelector('a').focus()
  else if (focus) burger.focus()
}
burger.onclick = () => toggleNav(!nav.classList.contains('open'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) toggleNav(false, true)
})
document.addEventListener('click', (e) => {
  if (!burger.contains(e.target)) toggleNav(false)
})
document.addEventListener('focusin', (e) => {
  if (!nav.contains(e.target) && !burger.contains(e.target)) toggleNav(false)
})
matchMedia('(min-width:801px)').addEventListener('change', () => toggleNav(false))
const search = $('#search'),
  categories = $('#categories'),
  items = $('#items')
const defaultSection = catalog.categories.find((g) => g.key === 'caliente') ?? catalog.categories[0]
let current = defaultSection
// Listas y fotos comparten los mismos productos. Sólo se ilustra la ficha exacta.
const look = $('#look')
let browsingPhotos = false
let photoSection = null
let showPicks = true
look.hidden = !menu.products.some((p) => p.image)
look.onclick = () => {
  browsingPhotos = !browsingPhotos
  if (!browsingPhotos && photoSection) {
    current = photoSection
    showPicks = false
  }
  photoSection = null
  render()
  history.replaceState(null, '', browsingPhotos ? '#carta-fotos' : showPicks ? '#carta' : categoryHash(current.key))
}

const room = { image: 'entrada', caption: 'El salón de VAGA' }
function showcase(product) {
  const file = asset(product.image + '.webp')
  const photo = $('#featured')
  photo.hidden = false
  photo.onerror = () => {
    photo.hidden = true
  }
  if (photo.getAttribute('src') !== file) photo.src = file
  photo.className = product.image
  const cover = $('#cover')
  const selectable = menu.index.has(product.id)
  cover.disabled = !selectable
  cover.onclick = selectable ? () => configure(product.id) : null
  const caption = $('.cover-caption')
  caption.replaceChildren(product.caption || product.name)
  if (selectable) caption.append(node('span', {}, 'Elegir · ' + money(product.price)))
}
// Una salida al pie de cada sección, sin cubrir la carta con otra barra flotante.
const onward = node('nav', { className: 'onward', ariaLabel: 'Seguir recorriendo la carta' })
items.after(onward)
function continueMenu(query, gallery, count) {
  onward.hidden = !count
  onward.replaceChildren()
  if (!count) return
  if (query) {
    onward.append(button('Cambiar búsqueda', () => {
      search.focus({ preventScroll: true })
      search.select()
      search.scrollIntoView({ block: 'center' })
    }, 'link'))
  } else if (!gallery) {
    const sections = catalog.categories
    const next = sections[(sections.indexOf(current) + 1) % sections.length]
    const link = node('a', { href: categoryHash(next.key), className: 'next-menu' },
      node('span', {}, node('small', {}, 'Seguí con'), node('strong', {}, next.name)))
    const cover = next.items.find((p) => p.image)
    if (cover) {
      const print = node('img', { src: asset('mini-' + cover.image + '.webp'), alt: '', loading: 'lazy' })
      print.onerror = () => print.remove()
      link.prepend(print)
    }
    onward.append(link)
  }
  onward.append(node('a', { href: '#carta', className: 'link' }, 'Volver a la carta'))
}
function displayPhotos(list, rows, results) {
  const grid = node('div', { className: 'photo-grid' })
  const remaining = new Map()
  // Los tres destacados de portada van juntos, sin asignar su foto a otras variantes.
  const photos = new Map()
  list.forEach((product, i) => {
    if (product.image) {
      photos.set(product.id, rows[i])
    } else {
      if (!remaining.has(product.group)) remaining.set(product.group, [])
      remaining.get(product.group).push(rows[i])
    }
  })
  for (const id of highlights) {
    if (photos.has(id)) grid.append(photos.get(id))
    photos.delete(id)
  }
  grid.append(...photos.values())
  items.replaceChildren()
  if (grid.childElementCount) items.append(grid)
  if (!remaining.size) return
  const more = node('div', { className: 'rest-menu' })
  const count = list.length - grid.childElementCount
  if (grid.childElementCount) {
    const heading = node('h3', { tabIndex: -1 }, 'Más de la carta')
    more.append(heading)
    results.append(button('Ver ' + count + (count === 1 ? ' opción más ↓' : ' opciones más ↓'), () => {
      heading.focus({ preventScroll: true })
      heading.scrollIntoView({ block: 'start' })
    }, 'link'))
  }
  for (const [key, entries] of remaining) {
    const section = catalog.categories.find((c) => c.key === key)
    const title = node(grid.childElementCount ? 'h4' : 'h3', {}, section.name)
    more.append(node('div', { className: 'menu-group' }, title, ...entries))
  }
  items.append(more)
}

function render() {
  const query = search.value.trim()
  const gallery = browsingPhotos
  const scope = gallery
    ? menu.products.filter((p) => !photoSection || p.group === photoSection.key)
    : current.items
  const { list, kind } = query ? menu.lookup(query) : { list: scope }
  $('#carta').classList.toggle('in-photos', gallery)
  shelf.hidden = !!query || gallery || !showPicks
  $('.subcarta').hidden = shelf.hidden
  $('.subcarta').textContent = current.name
  $('#look-text').textContent = gallery ? 'Ver en lista' : 'Ver en fotos'
  allPhotos.hidden = !gallery
  $('#clear').hidden = !search.value
  $('#current').textContent = query ? 'Resultados' : gallery ? photoSection?.name || 'Toda la carta' : current.name
  const results = $('#results')
  $('.menu-layout .note').hidden = !list.length
  $('.allergy').hidden = kind === 'consult'
  const message =
    kind === 'consult'
      ? 'Consultanos antes de pedir'
      : list.length
        ? list.length === 1
          ? '1 resultado en la carta'
          : list.length + ' resultados en la carta'
        : 'No encontramos coincidencias.'
  results.replaceChildren()
  if (gallery && !query) results.append((photoSection?.name || 'Toda la carta') + ' · ' + list.length)
  if (query) results.append(list.length ? message : node('strong', {}, message))
  if (query && kind === 'consult') {
    results.append(
      text(
        'Para saber si un producto es adecuado para vos, necesitamos revisar los ingredientes y la preparación. No podemos garantizar la ausencia de trazas.',
      ),
      node(
        'a',
        { href: channel, target: '_blank', rel: 'noopener noreferrer' },
        'Consultar a VAGA por WhatsApp ↗',
      ),
    )
  } else if (query && !list.length) {
    results.append(text('Probá con otra palabra o elegí una de las categorías de arriba.'))
  } else if (query && kind === 'milk') {
    results.append(text('Cafés con opción de leche. Podés elegirla al abrir cada bebida.'))
  } else if (query && kind === 'category') {
    results.append(
      text(
        'Mostramos la sección «Sin café». Si necesitás evitar la cafeína, consultanos antes de pedir.',
      ),
    )
  }
  $('.delivery-note').hidden = !list.length
  if (query && !list.length) {
    results.append(
      button(
        browsingPhotos ? 'Volver a las fotos' : 'Volver a ' + current.name,
        () => $('#clear').click(),
        'link',
      ),
    )
  }
  const active = gallery ? photoSection?.key || '' : showPicks ? null : current.key
  for (const b of categories.children)
    b.setAttribute('aria-pressed', String(!query && b.dataset.key === active))
  if (!gallery) showcase(list.find((p) => p.image) || room)
  const rows = list.map((p) => {
    const b = button(
      '',
      () => {
        // Safari no siempre enfoca un botón pulsado con el dedo.
        b.focus({ preventScroll: true })
        configure(p.id)
      },
      'item',
    )
    b.dataset.id = p.id
    if (p.image) {
      const thumb = node('img', {
        className: 'mini ' + p.image,
        decoding: 'async',
        alt: '',
        loading: 'lazy',
        src: asset((gallery ? '' : 'mini-') + p.image + '.webp'),
      })
      if (gallery) {
        const mount = node('span', { className: 'mount ' + p.image }, thumb)
        mount.setAttribute('aria-hidden', 'true')
        thumb.onerror = () => {
          mount.classList.add('unavailable')
          mount.replaceChildren(node('span', {}, 'Foto no disponible'))
        }
        b.append(mount)
      } else {
        thumb.onerror = () => thumb.remove()
        b.append(thumb)
      }
    }
    if (!gallery) {
      const preview = () => {
        if (matchMedia('(min-width:801px)').matches) showcase(p.image ? p : room)
      }
      b.onfocus = preview
      b.onpointermove = (event) => {
        if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) preview()
      }
    }
    const title = node('span', { className: 'info' }, p.name)
    if (p.desc) title.append(node('small', {}, p.desc))
    title.append(node('small', { className: 'in-order', hidden: true }))
    b.append(
      title,
      node('span', { className: 'leader', ariaHidden: 'true' }),
      node('span', { className: 'price choose-item' }, money(p.price)),
    )
    return b
  })
  if (gallery) displayPhotos(list, rows, results)
  else items.replaceChildren(...rows)
  continueMenu(query, gallery, rows.length)
  markItems()
}
function markItems() {
  const quantities = new Map()
  for (const { id, qty } of order.data.lines) quantities.set(id, (quantities.get(id) || 0) + qty)
  for (const item of [...items.querySelectorAll('.item'), ...shelf.children]) {
    const count = quantities.get(Number(item.dataset.id || item.dataset.pick))
    const badge = item.querySelector('.in-order')
    badge.hidden = !count
    badge.textContent = count ? count + ' en tu pedido' : ''
  }
}
function choose(section, featured = false) {
  showPicks = featured
  current = section
  browsingPhotos = false
  photoSection = null
  search.value = ''
  render()
}
function categoryHash(key) {
  return '#' + categoryId(key)
}
function filterPhotos(section) {
  photoSection = section
  search.value = ''
  render()
}
const allPhotos = button('Todas', () => filterPhotos(null), 'category')
allPhotos.dataset.key = ''
categories.append(allPhotos)
for (const section of catalog.categories) {
  const b = button(
    section.name,
    () => {
      if (browsingPhotos) return filterPhotos(section)
      choose(section)
      const hash = categoryHash(section.key)
      if (matchMedia('(max-width:800px)').matches) {
        const overlap =
          categories.getBoundingClientRect().bottom - items.getBoundingClientRect().top
        if (overlap > 0) window.scrollBy({ top: -overlap - 8, behavior: 'instant' })
      }
      if (location.hash !== hash) history.replaceState(null, '', hash)
    },
    'category',
  )
  const ns = 'http://www.w3.org/2000/svg'
  const drawing = document.createElementNS(ns, 'svg')
  drawing.setAttribute('aria-hidden', 'true')
  drawing.setAttribute('viewBox', '0 0 96 68')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#v-' + section.key)
  drawing.append(use)
  b.prepend(drawing)
  b.dataset.key = section.key
  categories.append(b)
}
search.oninput = render
search.addEventListener('keydown', (event) => {
  if (event.isComposing || !search.value.trim()) return
  if (event.key === 'Escape') {
    event.preventDefault()
    $('#clear').click()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const first = items.querySelector('.item') || $('#results a') || $('#results button')
    first?.focus({ preventScroll: true })
    first?.scrollIntoView({ block: 'center' })
  }
})
$('#clear').onclick = () => {
  search.value = ''
  render()
  search.focus()
}
function navigate(hash) {
  const aliases = {
    '#promos': '#carta',
    '#el-lugar': '#visitanos',
    '#donde-estamos': '#visitanos',
    '#empresas': '#eventos',
  }
  const category =
    hash === '#carta'
      ? defaultSection
      : catalog.categories.find((g) => categoryHash(g.key) === hash || hash === '#lista-' + g.key)
  if (hash === '#carta-fotos') {
    search.value = ''
    browsingPhotos = !look.hidden
    photoSection = null
    render()
    hash = '#carta'
  } else if (category) {
    choose(category, hash === '#carta')
    hash = '#carta'
  }
  const section = document.getElementById((aliases[hash] || hash).slice(1))
  if (!section || section.tagName !== 'SECTION') return
  toggleNav(false)
  section.tabIndex = -1
  section.focus({ preventScroll: true })
  section.scrollIntoView({ block: 'start' })
}
document.addEventListener('click', (e) => {
  const anchor = e.target.closest('a[href^="#"]')
  if (!anchor || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  const hash = anchor.hash
  if (location.hash !== hash) history.pushState(null, '', hash)
  navigate(hash)
})
window.addEventListener('hashchange', () => navigate(location.hash))
function updateBar() {
  markItems()
  const { lines } = order.data
  const count = lines.reduce((sum, v) => sum + v.qty, 0)
  $('#count').hidden = false
  $('#count').textContent = count
  $('.basket').setAttribute(
    'aria-label',
    'Mi pedido, ' + count + (count === 1 ? ' artículo' : ' artículos'),
  )
  $('.orderline').hidden = !count
  $('.orderline b').textContent = money(menu.total(lines))
}
function save(data) {
  if (!data.lines.length) notes = corner = ''
  order.save(data, notes.trim() || (data.mode === 'delivery' && corner.trim()))
  updateStorageNotice()
  updateBar()
}
function updateStorageNotice() {
  const status = $('#save-state')
  if (!status) return
  status.hidden = order.saved
  status.textContent = order.saved ? '' : order.notice
  const detail = $('#retention')
  if (detail)
    detail.textContent = order.saved
      ? 'Al recargar, se borran la esquina y las notas. Tu selección queda en esta pestaña.'
      : 'Copiá el resumen antes de cerrar esta pestaña. La selección se mantiene solo mientras seguís en la página.'
}
function step(qty, name, change) {
  const minus = label(
    button(icon('minus'), () => change(qty - 1), ''),
    'Restar una unidad de ' + name,
  )
  const plus = label(
    button(icon('plus'), () => change(qty + 1), ''),
    'Sumar una unidad de ' + name,
  )
  minus.disabled = qty <= 1
  plus.disabled = qty >= 99
  return node('div', { className: 'step' }, minus, node('span', {}, String(qty)), plus)
}
// Se conserva el encuadre completo también antes de ampliar.
function portrait(item) {
  const picture = image(item.image)
  picture.alt = item.name
  picture.className = item.image
  const caption = node('span', {}, 'Ampliar foto')
  const frame = button(
    picture,
    () => {
      const open = frame.classList.toggle('expanded')
      frame.setAttribute('aria-expanded', String(open))
      caption.textContent = open ? 'Reducir foto' : 'Ampliar foto'
      frame.setAttribute('aria-label', caption.textContent + ' de ' + item.name)
      if (!open) modal.scrollTop = 0
    },
    'photo',
  )
  frame.append(caption)
  frame.setAttribute('aria-label', 'Ampliar foto de ' + item.name)
  frame.setAttribute('aria-expanded', 'false')
  picture.onerror = () => frame.remove()
  return frame
}
function configure(id, edit = -1) {
  const item = menu.index.get(id),
    fields = menu.fields(item)
  const initial = edit < 0 ? null : order.data.lines[edit]
  const form = node('form', { id: 'config' })
  const photo = item.image ? portrait(item) : null
  if (item.desc) form.append(text(item.desc))
  if (item.options[0] === 'alfajor') {
    const units = item.options.length
    form.append(
      node(
        'p',
        { className: 'pack-price' },
        node('strong', {}, money(item.price / units) + ' por alfajor'),
        ' · ' + money(item.price) + ' el pack',
      ),
    )
  }
  let qty = initial?.qty || 1
  const inputs = fields.map((group, i) => {
    const chosen = initial?.picks[i] || []
    const option = (value) => value.name + (value.extra ? ' (+' + money(value.extra) + ')' : '')
    if (group.max === 1) {
      const groupName = group.key === 'leche' && fields.length === 1 ? 'Tipo de leche' : group.label
      const field = node('fieldset', { className: 'varieties' }, node('legend', {}, groupName))
      if (group.key === 'alfajor') field.classList.add('flavours')
      if (group.key === 'leche') field.classList.add('milk')
      const radios = group.values.map((v, n) => {
        const radio = node('input', {
          type: 'radio',
          name: group.key + i,
          value: String(n),
          checked: n === (chosen[0] ?? 0),
        })
        const row = node('label', {}, radio, v.name)
        if (v.extra) row.append(node('strong', {}, '+' + money(v.extra)))
        field.append(row)
        return radio
      })
      form.append(field)
      return () => [radios.findIndex((radio) => radio.checked)]
    }
    const fieldset = node(
      'fieldset',
      {},
      node(
        'legend',
        {},
        group.label + (group.min ? ' · elegí de ' + group.min + ' a ' + group.max : ' opcionales'),
      ),
    )
    const boxes = group.values.map((v, n) => {
      const input = node('input', {
        type: 'checkbox',
        checked: chosen.includes(n),
        name: group.key,
        value: String(n),
      })
      fieldset.append(node('label', { className: 'option' }, input, option(v)))
      return input
    })
    form.append(fieldset)
    return () => boxes.flatMap((box, n) => (box.checked ? [n] : []))
  })

  const allergy = node(
    'details',
    { className: 'allergy-help' },
    node('summary', {}, 'Ingredientes y alergias'),
    text(allergyNotice),
  )
  const ask = button(
    'Consultar por este producto',
    () => {
      // Conservar el formulario y sus controles para volver incluso durante una edición.
      const scroll = modal.scrollTop
      message(
        ingredientQuestion(menu, read()),
        () => {
          show(item.name, ...(photo ? [photo] : []), form)
          modal.scrollTop = scroll
          ask.focus()
        },
        'Consulta de ingredientes',
        null,
        true,
      )
    },
    'ask-kitchen',
  )
  allergy.append(text('No podemos garantizar la ausencia de trazas.'), ask)
  form.append(allergy)
  // Solo sugerir un par documentado en el catálogo cuando se parte de una unidad sin personalizar.
  const pair = edit < 0 && catalog.pairs.find((offer) => offer.components.includes(item.id))
  if (
    pair &&
    !fields.length &&
    !order.data.lines.some((line) => pair.components.includes(line.id))
  ) {
    const offer = menu.suggestion(pair.components.map((id) => ({ id, qty: 1, picks: [] })))
    if (offer && offer.promotion.id === pair.promotion) {
      const promo = button(
        '',
        () => {
          configure(offer.promotion.id)
          $('#config .under').onclick = () => configure(item.id)
        },
        'pair-offer',
      )
      promo.append(
        node('span', {}, offer.promotion.name + ' · ' + money(offer.promotion.price)),
        node('span', {}, 'Ahorrás ' + money(offer.saving) + ' frente a comprarlos por separado.'),
        node('u', {}, 'Ver promo'),
      )
      form.append(promo)
    }
  }
  const read = () => ({ id, qty, picks: inputs.map((get) => get()) })
  const cost = node('strong', { id: 'cost' })
  const unitPrice = node('small')
  const calculation = node('div', { className: 'calculation', role: 'status' }, unitPrice, cost)
  const amount = line(),
    error = live()
  function update(focus) {
    const record = read()
    const promo = form.querySelector('.pair-offer')
    if (promo) promo.hidden = qty !== 1
    cost.textContent = money(
      menu.valid(record)
        ? menu.price(record).total
        : qty *
            (item.price +
              fields.reduce(
                (sum, f, i) => sum + record.picks[i].reduce((n, j) => n + f.values[j].extra, 0),
                0,
              )),
    )
    error.textContent = ''
    const control = step(qty, item.name, (n) => {
      const dir = n > qty ? 2 : 0
      qty = n
      update(dir)
    })
    unitPrice.textContent =
      qty > 1 && menu.valid(record) ? qty + ' × ' + money(menu.price(record).unit) : ''
    amount.replaceChildren(control, calculation)
    if (focus !== undefined) {
      const selected = control.children[focus]
      ;(selected.disabled ? control.children[2 - focus] : selected).focus({ preventScroll: true })
    }
  }
  form.onchange = () => update()
  const submit = node('button', { type: 'submit', className: 'btn' },
    edit < 0 ? 'Agregar a mi pedido' : 'Guardar cambios')
  const back = button('Volver', () => (edit < 0 ? modal.close() : basket()), 'under')
  form.append(node('div', { className: 'buy' }, amount, error, line(submit, back)))
  form.onsubmit = (e) => {
    e.preventDefault()
    const record = read()
    if (!menu.valid(record)) {
      error.textContent = 'Elegí entre dos y cuatro frutas.'
      const fruit = form.querySelector('[name=frutas]:not(:checked)')
      fruit?.focus({ preventScroll: true })
      fruit?.closest('fieldset').scrollIntoView({ block: 'center' })
      return
    }
    const data = order.data
    if (edit >= 0) data.lines = menu.editLine(data.lines, edit, record)
    else {
      const next = menu.addLine(data.lines, record)
      if (!next) {
        error.textContent = 'Para un pedido de este tamaño, consultá por empresas.'
        return
      }
      data.lines = next
    }
    save(data)
    basket()
  }
  update()
  show(item.name, ...(photo ? [photo] : []), form)
}
function basket(undo = null) {
  const data = order.data
  const { lines } = data
  function refresh(index, selector, previous = null) {
    const y = modal.scrollTop
    save(data)
    basket(previous)
    if (previous) {
      const action = $('#undo')
      action.focus({ preventScroll: true })
      action.scrollIntoView({ block: 'nearest' })
      return
    }
    modal.scrollTop = y
    const controls = panel.querySelectorAll('.line')
    const row = controls[Math.min(index, controls.length - 1)]
    const target =
      row?.querySelector(selector + ':not(:disabled)') || row?.querySelector('.edit') || $('#more')
    target?.focus({ preventScroll: true })
  }
  const more = button(
    'Seguir eligiendo',
    () => {
      const origin = returnTo?.closest('#items .item, .especial')
      modal.close()
      if (origin?.isConnected) {
        returnTo = origin
        const rect = origin.getBoundingClientRect()
        const top = Math.max($('#top').offsetHeight, categories.getBoundingClientRect().bottom)
        if (rect.top < top || rect.bottom > innerHeight - 90)
          origin.scrollIntoView({ block: 'center', behavior: 'instant' })
        return
      }
      $('#carta').scrollIntoView()
      returnTo =
        browsingPhotos && !search.value.trim()
          ? look
          : categories.querySelector('[aria-pressed=true]') || search
      returnTo.focus({ preventScroll: true })
    },
    'btn outline',
  )
  more.id = 'more'
  const parts = [
    node('p', {
      id: 'save-state',
      role: 'status',
      className: 'storage-notice',
      hidden: order.saved,
      textContent: order.saved ? '' : order.notice,
    }),
  ]
  if (order.notice && order.saved) parts.push(text(order.notice, 'notice'))
  // Una sola operación reversible. Solo vive en el diálogo abierto, sin guardar texto personal.
  if (undo) {
    const action = button(
      'Deshacer',
      () => {
        save({ mode: data.mode ?? undo.mode, lines: undo.lines })
        basket()
        const row = panel.querySelectorAll('.line')[undo.index]
        row?.querySelector('.edit')?.focus()
      },
      'link',
    )
    action.id = 'undo'
    parts.push(node('div', { className: 'undo' }, text(undo.message), action))
  }
  if (!lines.length) {
    show('Mi pedido', ...parts, text('Todavía no elegiste nada.'), more)
    return
  }
  lines.forEach((record, i) => {
    const { name, detail, total, unit } = menu.price(record)
    const description = node('div', { className: 'line-name' }, node('strong', {}, name))
    const photo = menu.index.get(record.id).image
    if (photo) {
      const stamp = node('img', { src: asset('mini-' + photo + '.webp'), alt: '', className: photo })
      stamp.onerror = () => stamp.remove()
      description.prepend(stamp)
    }
    if (detail) {
      const milk = menu.index.get(record.id).options
      const label =
        milk.length === 1 && milk[0] === 'leche'
          ? detail
              .replace('Leche · Avena (vegetal)', 'Leche de avena')
              .replace(/^Leche · (.)/, (_, letter) => 'Leche ' + letter.toLowerCase())
          : detail
      description.append(node('small', {}, label))
    }
    const price = node('div', { className: 'line-price' }, money(total))
    if (record.qty > 1) price.append(node('small', {}, record.qty + ' × ' + money(unit)))
    const product = node('div', { className: 'line' }, line(description, price))
    const control = step(record.qty, name, (q) => {
      const dir = q > record.qty ? 'last' : 'first'
      record.qty = q
      refresh(i, '.step button:' + dir + '-child')
    })
    product.append(
      line(
        control,
        label(
          button('Editar', () => configure(record.id, i), 'link edit'),
          'Editar ' + name,
        ),
        label(
          button(
            'Quitar',
            () => {
              const previous = {
                lines: [...lines],
                mode: data.mode,
                index: i,
                message: 'Quitaste ' + record.qty + ' × ' + name + '.',
              }
              lines.splice(i, 1)
              refresh(i, '.remove', previous)
            },
            'link remove',
          ),
          'Quitar ' + name,
        ),
      ),
    )
    parts.push(product)
  })
  const subtotal = menu.total(lines)
  const totalPosition = parts.length
  const missing = missingForDelivery(subtotal, local.delivery)
  const offer = menu.suggestion(lines)
  const promoWarning = node('p', { id: 'promo-warning', hidden: true })
  const afterDiscount = offer ? missingForDelivery(menu.total(offer.next), local.delivery) : 0
  if (afterDiscount)
    promoWarning.textContent =
      'Con esta promo te faltarían ' + money(afterDiscount) + ' para el envío.'
  if (offer)
    parts.push(
      node(
        'div',
        { className: 'offer' },
        offer.promotion.name + ' por ' + money(offer.promotion.price),
        ...(offer.detail ? [node('small', {}, offer.detail)] : []),
        promoWarning,
        button(
          'Pasar a la promo y ahorrar ' + money(offer.saving),
          () => {
            const previous = {
              lines: data.lines,
              mode: data.mode,
              index: 0,
              message: 'Aplicaste la promo. Ahorraste ' + money(offer.saving) + '.',
            }
            data.lines = offer.next
            refresh(offer.next.length - 1, '.edit', previous)
          },
          'link',
        ),
      ),
    )
  const related = node('div', { className: 'accompaniments' })
  if (lines.every((v) => menu.index.get(v.id).drink)) {
    const extras = node('div', { className: 'extras' }, text('¿Algo para acompañar?'))
    for (const id of catalog.accompaniments) {
      const p = menu.index.get(id)
      const add = button(p.name, () => configureFromCart(id), 'link')
      add.dataset.addon = id
      add.append(node('span', {}, '+ ' + money(p.price)))
      extras.append(add)
    }
    related.append(extras)
  }
  const mode = node('fieldset', {}, node('legend', {}, '¿Cómo lo querés recibir?'))
  const tabs = node('div', { className: 'tabs' })
  mode.append(tabs)
  const input = node('input', { type: 'text', value: corner, maxLength: 100, autocomplete: 'off' })
  const address = node('label', {}, 'Esquina de referencia (opcional)', input)
  const info = text('', 'muted'),
    subtitle = node('span'),
    amount = line(subtitle, node('span', {}, money(subtotal)))
  amount.classList.add('total')
  const comment = node('textarea', {
    value: notes,
    maxLength: 240,
    rows: 1,
    autocomplete: 'off',
    placeholder:
      data.mode === 'pickup' ? 'Por ejemplo, la hora de retiro' : '¿Algo que debamos saber?',
  })
  const error = live()
  const minimum = node('p', { id: 'minimum', role: 'status', className: 'minimum' })
  // Solo mostrar productos cuyo precio base alcanza el mínimo sin agregar extras.
  // Se abre la ficha y se espera confirmación. Nunca modificar el pedido al sugerir.
  const ideas = node('div', { className: 'delivery-ideas', hidden: true })
  const options = []
  const suggestions = missing ? menu.products
    .filter((p) => ['salados', 'dulces'].includes(p.group) && p.price >= missing &&
      menu.fields(p).every((field) => !field.min) &&
      menu.addLine(lines, { id: p.id, qty: 1, picks: p.options.map(() => []) }))
    .sort((a, b) => a.price - b.price).slice(0, 2) : []
  for (const p of suggestions) {
    const idea = button(p.name, () => configureFromCart(p.id), 'idea')
    idea.dataset.addon = p.id
    if (p.image) {
      const photo = node('img', { src: asset('mini-' + p.image + '.webp'), alt: '', loading: 'lazy' })
      photo.onerror = () => photo.remove()
      idea.prepend(photo)
    }
    idea.append(node('strong', {}, '+ ' + money(p.price)))
    options.push(idea)
  }
  const afterNotes = node('div', { className: 'alternatives' })
  function changeMode() {
    const shipping = data.mode === 'delivery'
    const short = shipping && missing > 0
    address.hidden = !shipping
    promoWarning.hidden = !shipping || !afterDiscount
    compose.hidden = short
    compose.textContent = data.mode === 'local' ? 'Mostrar pedido' : 'Revisar pedido'
    more.textContent = short ? 'Sumar productos' : 'Seguir eligiendo'
    more.classList.toggle('outline', !short)
    minimum.hidden = !short
    ideas.hidden = !short || !suggestions.length
    // Mantener un único grupo de acompañamientos en el documento.
    ideas.replaceChildren(...(short ? options : []))
    afterNotes.replaceChildren(...(short ? [] : [related]))
    minimum.textContent = short
      ? 'Te faltan ' + money(missing) + ' para el envío. Podés sumar productos o elegir retiro.'
      : ''
    subtitle.textContent = 'Total estimado'
    info.textContent = shipping
      ? deliveryTerms(local) + ' Confirmamos la zona por WhatsApp.'
      : data.mode === 'pickup'
        ? 'Retiro en ' + local.street + ' ' + local.number + '. Coordinamos la hora por WhatsApp.'
        : data.mode === 'local'
          ? 'Mostrá el resumen al equipo en el local.'
          : ''
    error.textContent = ''
  }
  for (const [value, name] of [
    ['local', 'En el local'],
    ['pickup', 'Retiro'],
    ['delivery', 'Envío'],
  ]) {
    const radio = node('input', {
      type: 'radio',
      name: 'mode',
      className: 'sr',
      value,
      checked: data.mode === value,
    })
    radio.onchange = () => {
      if (value !== 'delivery') {
        corner = ''
        input.value = ''
      }
      data.mode = value
      comment.placeholder =
        value === 'pickup' ? 'Por ejemplo, la hora de retiro' : '¿Algo que debamos saber?'
      save(data)
      changeMode()
    }
    tabs.append(node('label', {}, radio, name))
  }
  input.oninput = () => {
    corner = input.value
    save(data)
  }
  comment.oninput = () => {
    notes = comment.value
    save(data)
  }
  const compose = button('Revisar pedido', () => {
    if (!data.mode) {
      error.textContent = 'Elegí la modalidad arriba para seguir.'
      tabs.querySelector('input').focus({ preventScroll: true })
      mode.scrollIntoView({ block: 'center', behavior: 'instant' })
      return
    }
    if (data.mode === 'local') {
      showCounter(data)
      return
    }
    message(summary(menu, data, local, corner, notes), basket, 'Consulta de pedido')
  })
  compose.id = 'compose'
  changeMode()
  parts.splice(totalPosition, 0, amount)
  parts.push(
    mode,
    error,
    minimum,
    ideas,
    info,
    address,
    node('label', {}, 'Aclaraciones (opcional)', comment),
    node('p', { id: 'retention', className: 'muted' }),
    afterNotes,
    node('div', { className: 'checkout' }, compose, more),
  )
  show('Mi pedido', ...parts)
  updateStorageNotice()
}
function configureFromCart(id) {
  const y = modal.scrollTop
  configure(id)
  $('#config .under').onclick = () => {
    basket()
    modal.scrollTop = y
    panel.querySelector('[data-addon="' + id + '"]')?.focus({ preventScroll: true })
  }
}
$('.basket').onclick = () => basket()
$('.orderline').onclick = () => basket()
// Vista de mostrador. Usa las mismas variantes e importes que el carrito.
function showCounter(data) {
  const receipt = node('section', { className: 'counter', ariaLabel: 'Para consumir en el local' })
  const items = node('ul')
  for (const record of data.lines) {
    const { name, detail, total } = menu.price(record)
    const row = node(
      'li',
      {},
      node('span', { className: 'units' }, record.qty + ' ×'),
      node('strong', {}, name),
      node('span', {}, money(total)),
    )
    if (detail) row.append(node('small', {}, detail))
    items.append(row)
  }
  receipt.append(items)
  if (customerText(notes)) receipt.append(text('Nota · ' + customerText(notes), 'counter-notes'))
  receipt.append(line('Total estimado', node('strong', {}, money(menu.total(data.lines)))))
  message(summary(menu, data, local, '', notes), basket, 'Mostrá tu pedido', receipt)
}
function message(value, back, title, receipt = null, business = false) {
  const box = label(
    node('textarea', {
      readOnly: true,
      value,
      rows: 8,
      id: 'message',
      spellcheck: false,
      autocomplete: 'off',
    }),
    'Resumen de la consulta',
  )
  const result = live()
  result.className = 'contact-status'
  const copy = button('Copiar mensaje', async () => {
    try {
      await navigator.clipboard.writeText(value)
      result.textContent = receipt ? 'Pedido copiado.' : 'Mensaje copiado. Todavía no se envió.'
    } catch {
      box.hidden = false
      box.focus()
      box.select()
      box.setSelectionRange(0, box.value.length)
      result.textContent = 'Seleccionamos el texto. Usá Copiar en tu dispositivo.'
    }
  })
  if (receipt) {
    box.hidden = true
    copy.textContent = 'Copiar pedido'
    copy.className = 'btn outline'
    show(
      title,
      receipt,
      text('El equipo te confirma disponibilidad y precio.'),
      box,
      result,
      copy,
      button('Volver', () => back(), 'under'),
    )
    return
  }
  // No exponer el texto del pedido en el DOM como destino de un enlace ni permitir que se precargue.
  const destination = new URL(channel)
  destination.searchParams.set('text', value)
  const tooLong = destination.href.length > 1800
  const whatsapp = button(tooLong ? 'Abrir chat de WhatsApp' : 'Continuar en WhatsApp', () => {
    // Con noopener, un resultado nulo también es normal al abrir otra pestaña.
    try {
      window.open(tooLong ? channel : destination.href, '_blank', 'noopener,noreferrer')
      result.textContent = 'Si ya mandaste el mensaje, esperá la respuesta de VAGA.'
    } catch {
      result.textContent = 'No pudimos abrir WhatsApp. Copiá el mensaje y usá el número de abajo.'
    }
  })
  whatsapp.id = 'whatsapp'
  if (!tooLong) copy.className = 'btn outline'
  const help =
    (business ? 'Revisá tu consulta.' : 'VAGA confirma disponibilidad, precio final y horario.') +
    (tooLong
      ? ' El mensaje es largo. Copialo y pegalo en el chat para que llegue completo.'
      : ' WhatsApp se abre con el texto en un enlace. Tocá Enviar en el chat para mandarlo.')
  show(
    title,
    text(help),
    box,
    result,
    ...(!tooLong ? [whatsapp] : []),
    copy,
    ...(tooLong ? [whatsapp] : []),
    node(
      'p',
      { className: 'manual-contact' },
      'Si no se abre el chat, pegá el mensaje en WhatsApp al ',
      node('strong', {}, nationalPhone(local.whatsapp)),
      '.',
    ),

    external(),
    button('Volver', () => back(), 'under'),
  )
  box.rows = 5
  box.rows = Math.max(
    5,
    Math.min(16, Math.ceil((box.scrollHeight - 24) / parseFloat(getComputedStyle(box).lineHeight))),
  )
}
function montevideoToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: local.timeZone }).format(new Date())
}
function request(kind) {
  const wholesale = kind === 'Mayoristas'
  const form = node('form', { autocomplete: 'off', className: 'brief' })
  const fields = wholesale
    ? ['Producto de interés', 'Unidades estimadas', 'Frecuencia y zona']
    : ['Fecha tentativa', 'Personas', 'Zona y horario']
  const values = fields.map((name, i) => {
    const input = node('input', {
      type: i === 1 ? 'number' : i === 0 && !wholesale ? 'date' : 'text',
      maxLength: 100,
      required: i === 1 || (wholesale && i === 0),
      min: i === 1 ? '1' : '',
      step: '1',
    })
    if (i === 1) input.max = '100000'
    if (input.type === 'date') input.min = montevideoToday()
    if (i === 0 && wholesale) input.pattern = '.*\\S.*'
    form.append(node('label', {}, name + (input.required ? '' : ' (opcional)'), input))
    return input
  })
  const purpose = wholesale
    ? '¿Qué tipo de negocio tenés?'
    : kind === 'Oficinas y empresas'
      ? '¿Es para una ocasión o lo necesitan seguido?'
      : '¿Qué van a celebrar?'
  const context = node('input', { type: 'text', maxLength: 100 })
  form.append(node('label', {}, purpose + ' (opcional)', context))
  // Ejemplos editables, nunca incluidos en la consulta sin una elección.
  const suggestions = wholesale
    ? ['Cafetería', 'Tienda', 'Hotel']
    : kind === 'Oficinas y empresas'
      ? ['Una reunión', 'Cada semana', 'Cada mes']
      : ['Cumpleaños', 'Civil', 'Encuentro']
  const examples = node('div', {
    className: 'examples',
    role: 'group',
    ariaLabel: 'Ejemplos para ' + purpose,
  })
  const sync = () => {
    for (const choice of examples.children)
      choice.setAttribute('aria-pressed', String(choice.textContent === context.value))
  }
  for (const example of suggestions) {
    examples.append(
      button(
        example,
        () => {
          if (context.value && !suggestions.includes(context.value)) return
          context.value = context.value === example ? '' : example
          sync()
        },
        'example',
      ),
    )
  }
  context.oninput = () => {
    examples.hidden = !!context.value && !suggestions.includes(context.value)
    sync()
  }
  sync()
  form.append(examples)
  const note = node('textarea', { maxLength: 360 })
  form.append(
    node('label', {}, 'Contanos un poco más (opcional)', note),
    text('Te preparamos un mensaje para consultar condiciones y presupuesto.', 'muted'),
    node('button', { type: 'submit', className: 'btn' }, 'Preparar consulta'),
  )
  const open = () => show(kind, form)
  form.onsubmit = (e) => {
    e.preventDefault()
    if (wholesale && !customerText(values[0].value)) {
      values[0].focus()
      return
    }
    if (!wholesale) {
      values[0].min = montevideoToday()
      if (!values[0].reportValidity()) return
    }
    const kindLabel = wholesale
      ? 'Tipo de negocio'
      : kind === 'Oficinas y empresas'
        ? 'Frecuencia u ocasión'
        : 'Evento'
    const description = [
      '¡Hola, VAGA! Me gustaría consultar por ' + kind.toLowerCase() + '.',
      ...values.map((v, i) => {
        if (!customerText(v.value)) return ''
        const value =
          v.type === 'date' ? v.value.split('-').reverse().join('/') : customerText(v.value)
        return fields[i] + ' · ' + value
      }),
      customerText(context.value) ? kindLabel + ' · ' + customerText(context.value) : '',
      customerText(note.value) ? 'Detalle · ' + customerText(note.value) : '',
      '¿Me pasan disponibilidad y presupuesto?',
    ]
      .filter(Boolean)
      .join('\n')
    message(description, open, 'Tu consulta', null, true)
  }
  open()
}
for (const kind of ['Catering y eventos', 'Oficinas y empresas', 'Mayoristas']) {
  const b = button(kind, () => request(kind), 'request')
  b.append(node('span', {}, 'Consultar'))
  $('#requests').append(b)
}
$('#privacy').onclick = () =>
  show(
    'Privacidad',
    text(
      'Si tu navegador lo permite, guardamos en esta pestaña los productos, las opciones, las cantidades y la modalidad. Para borrar tu selección, quitá los artículos. Las notas se borran al vaciar el pedido o recargar. También borramos la esquina al salir de Envío.',
    ),
    text(
      'La web no procesa pagos ni envía pedidos automáticamente. El portapapeles se usa al elegir Copiar. Al continuar en WhatsApp, el resumen se incluye en el enlace y puede quedar en el historial del navegador. Evitá datos sensibles. Si abrís WhatsApp, Instagram o Google Maps, se aplican las condiciones de esos servicios.',
    ),
    text('No hay píxeles publicitarios ni analítica de terceros.'),
  )
// Se conserva la vista anterior hasta que se pueda mostrar la nueva foto principal.
const album = $('.album')
const views = Array.from(album.querySelectorAll('.views button'))
const places = [
  [null, 'El salón de VAGA'],
  ['barra-vaga.jpg', 'La barra de VAGA y la máquina de café', 'cafe-en-barra.webp', 'Extracción de espresso'],
  ['plaza-desde-vaga.jpg', 'Vista a la plaza desde la mesa junto a la ventana', 'dos-vasos.webp', 'Cafés de VAGA bajo los árboles'],
]
let requested = 0
let currentView = 0
let pendingView = 0
async function chooseView(index) {
  const ticket = ++requested
  const next = (index + views.length) % views.length
  pendingView = next
  const [file, description, detail, detailAlt] = places[next]
  const status = $('#view-status')
  album.setAttribute('aria-busy', 'true')
  status.className = 'sr-only'
  status.textContent = ''
  try {
    let photo
    if (file) {
      const main = node('img', { alt: description, draggable: false, src: asset(file) })
      const wide = matchMedia('(min-width:761px)').matches
      const closeup = node('img', {
        alt: detailAlt,
        draggable: false,
        loading: wide ? 'eager' : 'lazy',
        src: asset(detail),
      })
      photo = node('div', { className: 'view-photo' }, main, closeup)
      closeup.onerror = () => closeup.remove()
      await Promise.all([main.decode(), wide && closeup.decode().catch(() => closeup.remove())])
    }
    if (ticket !== requested) return
    album.querySelector('.view-photo')?.remove()
    if (photo) album.prepend(photo)
    $('.opening').hidden = !!photo
    currentView = next
    $('.stage').dataset.view = next
    views.forEach((el, i) => el.setAttribute('aria-pressed', String(i === next)))
    status.textContent = description
  } catch {
    if (ticket !== requested) return
    pendingView = currentView
    status.className = 'view-error'
    status.textContent = 'No se pudo cargar la foto. Probá de nuevo.'
  } finally {
    if (ticket === requested) album.removeAttribute('aria-busy')
  }
}
views.forEach((el, i) => {
  el.onclick = () => chooseView(i)
  el.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? views.length - 1
          : (i + (e.key === 'ArrowLeft' ? -1 : 1) + views.length) % views.length
    views[next].focus({ preventScroll: true })
    chooseView(next)
  }
})
// La foto se puede deslizar también desde la franja de enlaces.
const stage = $('.stage')
let gesture,
  swipe = false
stage.onpointerdown = (e) => {
  swipe = false
  if (!e.isPrimary || e.target.closest('button') || e.button !== 0) return
  gesture = { x: e.clientX, y: e.clientY, id: e.pointerId }
}
stage.ondragstart = (e) => {
  if (gesture) e.preventDefault()
}
stage.onpointermove = (e) => {
  if (gesture?.id !== e.pointerId) return
  if (Math.abs(e.clientX - gesture.x) > 10 && !stage.hasPointerCapture(e.pointerId)) {
    stage.setPointerCapture(e.pointerId)
    swipe = true
  }
}
stage.onpointercancel = stage.onlostpointercapture = () => {
  gesture = null
}
stage.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return
  const dx = e.clientX - gesture.x
  const dy = e.clientY - gesture.y
  gesture = null
  if (Math.abs(dx) > 46 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
    swipe = true
    chooseView(pendingView + (dx < 0 ? 1 : -1))
  }
}
stage.addEventListener(
  'click',
  (e) => {
    if (swipe && e.detail) {
      e.preventDefault()
      e.stopPropagation()
    }
    swipe = false
  },
  true,
)
// Antojos de Sites V5. El precio y las variantes provienen de la misma carta.
// Cada postal se cambia de a dos imágenes y sólo al pedirla. La última elección gana.
const postcards = [
  [
    'La plaza',
    '¿Acá o en',
    'la plaza?',
    'Hay días de mesa larga y otros de cruzar con el café en la mano. Plaza Zabala queda justo enfrente.',
    ['mesa', 'Café y tostadas en una mesa de VAGA'],
    ['plaza-vaso', 'Un vaso de VAGA al sol entre las flores de la plaza'],
  ],
  [
    'La barra',
    'Primero,',
    'el café.',
    'El ruido del molino, el primer hilo de café. Desde la barra se ve todo.',
    ['molino', 'Granos de café cayendo en el molino'],
    ['cafe-en-barra', 'Espresso recién extraído en la barra'],
  ],
  [
    'La mesa',
    'Un rato',
    'al sol.',
    'La luz de la ventana va cambiando de mesa. A esta hora le toca al roll de canela.',
    ['dulce', 'Glaseado sobre un roll de canela'],
    ['junto-a-la-ventana', 'Café y flores junto a la ventana del salón'],
  ],
  [
    'La pausa',
    '¿Partimos',
    'una cookie?',
    'Una mano de cada lado. Y un café frío para acompañar.',
    ['chocolate', 'Dos manos parten una cookie'],
    ['servir', 'Preparación de un café frío en la barra'],
  ],
  [
    'Para llevar',
    'Nos vemos',
    'afuera.',
    'Un café para vos y otro para quien te espera del otro lado de la plaza.',
    ['para-llevar', 'Entrega de un vaso de VAGA en el mostrador'],
    ['dos-vasos', 'Dos vasos de VAGA entre las ramas'],
  ],
]
const chapters = $('.chapters')
let choice = 0
postcards.forEach(([name, title, accent, copy, ...pair], index) => {
  const tab = button(
    name,
    async () => {
      const request = ++choice
      const status = $('#post-status')
      status.textContent = 'Cargando fotos'
      try {
        const photos = await Promise.all(
          pair.map(async ([file, alt]) => {
            const img = image(file, alt)
            await img.decode()
            return img
          }),
        )
        if (request !== choice) return
        document
          .querySelectorAll('.pause .print')
          .forEach((print, i) => print.replaceChildren(photos[i]))
        $('#pause-title').replaceChildren(title, node('br'), node('em', {}, accent))
        $('.pause-text p').textContent = copy
        for (const control of chapters.children)
          control.setAttribute('aria-pressed', String(control === tab))
        status.textContent = title + ' ' + accent + ' ' + copy
      } catch {
        if (request === choice)
          status.textContent = 'No se pudieron cargar las fotos. Probá otra vez.'
      }
    },
    'chapter',
  )
  tab.setAttribute('aria-pressed', String(index === 0))
  chapters.append(tab)
})
const picks = catalog.featured.map((id) => menu.index.get(id))
const highlights = [picks[1].id, picks[0].id, picks[2].id]
// Los tres accesos usan las mismas fichas, precios y variantes que la lista.
const mainDrink = menu.index.get(98)
const drinkLink = $('.vaso')
const drinkPhoto = drinkLink.querySelector('img')
const fallbackDrink = () => {
  if (drinkPhoto.getAttribute('src') !== asset('mini-caramel.webp')) {
    drinkPhoto.src = asset('mini-caramel.webp')
  } else {
    drinkPhoto.hidden = true
    drinkLink.classList.add('sin-vaso')
    drinkLink.textContent = mainDrink.name + ' · ' + money(mainDrink.price)
  }
}
drinkPhoto.onerror = fallbackDrink
if (drinkPhoto.complete && !drinkPhoto.naturalWidth) fallbackDrink()
label(drinkLink, 'Elegir ' + mainDrink.name + ', ' + money(mainDrink.price))
drinkLink.onclick = (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  event.stopPropagation()
  event.currentTarget.focus({ preventScroll: true })
  configure(mainDrink.id)
}
const shelf = $('#barra-vaga')
for (const id of highlights) {
  const p = menu.index.get(id)
  const entry = button('', () => {
    entry.focus({ preventScroll: true })
    configure(p.id)
  }, 'especial')
  const pic = node('img', {
    alt: '',
    draggable: false,
    loading: 'lazy',
    src: asset((matchMedia('(max-width:600px)').matches ? 'mini-' : '') + p.image + '.webp'),
  })
  pic.onerror = () => { pic.hidden = true }
  entry.append(pic, node('strong', {}, p.name), node('span', {}, money(p.price)), node('u', {}, 'Elegir'))
  entry.dataset.pick = p.id
  entry.append(node('small', { className: 'in-order', hidden: true }))
  shelf.append(label(entry, 'Elegir ' + p.name + ', ' + money(p.price)))
}
const headlines = new Map([
  [173, ['Lo probás y', 'vas a repetir.']],
  [98, ['Que el calor', 'espere.']],
  [100, ['Café con', 'burbujas.']],
])
const carousel = $('#cafe')
const poster = $('.cutout img')
const picker = $('#pick-list')
let selected = 0
let loaded = false
function selectPick(index) {
  const previous = selected
  selected = (index + picks.length) % picks.length
  const p = picks[selected]
  const [first, last] = headlines.get(p.id) || ['De la carta', 'de VAGA.']
  carousel.dataset.slide = selected
  for (const line of carousel.querySelectorAll('.fondo-tipo text'))
    line.textContent = ['ROLLS', 'CARAMEL', 'TONIC'][selected]
  if (
    loaded &&
    previous !== selected &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    poster.animate
  ) {
    const side = (selected - previous + picks.length) % picks.length === 1 ? 1 : -1
    poster.getAnimations().forEach((a) => a.cancel())
    poster.animate(
      [
        {
          transform: 'translateX(' + side * 14 + '%) rotate(' + side * 5 + 'deg) scale(.93)',
          opacity: 0.42,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 460, easing: 'cubic-bezier(.19,1,.22,1)' },
    )
  }
  poster.dataset.photo = (p.id === 173 ? 'afiche-rolls' : p.image) + '.webp'
  if (loaded) poster.src = asset(poster.dataset.photo)
  $('#headline').replaceChildren(first, node('br'), node('em', {}, last))
  $('#pick-name').textContent = p.name
  $('#pick-price').textContent = money(p.price)
  label($('#pick-open'), 'Elegir ' + p.name)
  label($('.poster-art'), 'Ver opciones de ' + p.name + ', ' + money(p.price))
  Array.from(picker.children).forEach((b, i) =>
    b.setAttribute('aria-pressed', String(i === selected)),
  )
}
picks.forEach((p, i) => {
  const b = button('', () => selectPick(i), '')
  const thumb = node('img', { alt: '' })
  thumb.dataset.photo = p.image + '.webp'
  b.append(thumb)
  picker.append(label(b, p.name + ', ' + p.price + ' pesos'))
})
selectPick(0)
$('.prev').onclick = () => selectPick(selected - 1)
$('.next').onclick = () => selectPick(selected + 1)
$('#pick-open').onclick = () => configure(picks[selected].id)
carousel.onkeydown = (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  e.preventDefault()
  selectPick(selected + (e.key === 'ArrowRight' ? 1 : -1))
  if (picker.contains(e.target)) picker.children[selected].focus()
}
const art = $('.poster-art')
// El toque abre la ficha. Arrastrar cambia el antojo sin agregarlo ni abrirlo.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let startPoint
let dragged = false
const cutout = art.querySelector('.cutout')
art.onclick = (event) => {
  if (!dragged || event.detail === 0) configure(picks[selected].id)
  dragged = false
}
art.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return
  dragged = false
  startPoint = { x: e.clientX, y: e.clientY, id: e.pointerId }
  art.setPointerCapture(e.pointerId)
}
art.onpointermove = (e) => {
  if (startPoint?.id !== e.pointerId) return
  const dx = e.clientX - startPoint.x
  if (Math.abs(dx) > 10) dragged = true
  if (dragged && !reducedMotion.matches) {
    const distance = Math.max(-95, Math.min(95, dx * 0.55))
    cutout.style.transform = 'translateX(' + distance + 'px) rotate(' + distance / 24 + 'deg)'
  }
}
const resetGesture = () => {
  cutout.style.removeProperty('transform')
  startPoint = undefined
}
art.onpointercancel = resetGesture
art.onlostpointercapture = resetGesture
art.onpointerup = (e) => {
  if (startPoint?.id !== e.pointerId) return
  const dx = e.clientX - startPoint.x
  const dy = e.clientY - startPoint.y
  resetGesture()
  dragged ||= Math.hypot(dx, dy) > 10
  if (Math.abs(dx) > 40 && Math.abs(dx) > 1.4 * Math.abs(dy))
    selectPick(selected + (dx < 0 ? 1 : -1))
}
function loadPicks() {
  loaded = true
  carousel.querySelectorAll('[data-photo]').forEach((img) => {
    img.src = asset(img.dataset.photo)
  })
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        loadPicks()
        observer.disconnect()
      }
    },
    { rootMargin: '-90px 0px -2px' },
  )
  observer.observe(carousel)
} else loadPicks()

const destinations = [...nav.querySelectorAll('a')].map((a) => [a, $(a.hash)])
  .sort((a, b) => a[1].compareDocumentPosition(b[1]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
function highlight() {
  const header = $('#top')
  header.classList.toggle('light', scrollY > 48)
  let active = null
  for (const [a, section] of destinations) {
    if (section.getBoundingClientRect().top <= header.offsetHeight + 12) active = a
  }
  for (const [a] of destinations) {
    if (a === active && !a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'location')
    else if (a !== active) a.removeAttribute('aria-current')
  }
}
window.addEventListener('scroll', highlight, { passive: true })
window.addEventListener('resize', highlight)
updateBar()
render()
document.documentElement.classList.add('ready')
const firstRoute = location.hash || (document.body.dataset.entry === 'carta' ? '#carta' : '')
if (firstRoute) {
  navigate(firstRoute)
  // Una fuente tardía puede cambiar la altura del contenido que precede al destino.
  // Alinear solo la entrada inicial, sin quitar el foco a quien ya empezó a interactuar.
  const landing = document.activeElement
  if (landing?.tagName === 'SECTION') {
    const stop = new AbortController()
    const cancel = () => stop.abort()
    for (const type of ['pointerdown', 'keydown', 'wheel', 'hashchange'])
      window.addEventListener(type, cancel, { once: true, passive: true, signal: stop.signal })
    document.fonts.ready.then(() => {
      if (!stop.signal.aborted && document.activeElement === landing)
        landing.scrollIntoView({ block: 'start', behavior: 'instant' })
      cancel()
    })
  }
}
highlight()
