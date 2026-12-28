// Lógica de pedido independiente del DOM. Importes enteros en pesos uruguayos.
// Mismo identificador para el HTML inicial y el selector interactivo, aunque cambie el orden.
export const categoryId = (key) => (key === 'promos' ? 'promos' : 'carta-' + key)
export const formatMoney = (n) => '$' + n.toLocaleString('es-UY')
const normalized = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
export function createMenu(source) {
  const sections = source.categories
  const products = sections.flatMap((group) =>
    group.items.map((item) => ({
      ...item,
      group: group.key,
      drink: group.drink,
      category: group.name,
    })),
  )
  const index = new Map(products.map((item) => [item.id, item]))
  const fields = (item) =>
    item.options.map((key, i) => {
      const group = source.choices[key]
      const label =
        group.name + (item.options.filter((x) => x === key).length > 1 ? ' ' + (i + 1) : '')
      return { ...group, key, label }
    })
  function valid(line) {
    if (
      !line ||
      !Number.isInteger(line.qty) ||
      line.qty < 1 ||
      line.qty > 99 ||
      !Array.isArray(line.picks)
    )
      return false
    const item = index.get(line.id)
    return (
      !!item &&
      line.picks.length === item.options.length &&
      fields(item).every((group, i) => {
        const list = line.picks[i]
        return (
          Array.isArray(list) &&
          list.length >= group.min &&
          list.length <= group.max &&
          list.every(
            (v, k) =>
              Number.isInteger(v) &&
              v >= 0 &&
              v < group.values.length &&
              (k === 0 || v > list[k - 1]),
          )
        )
      })
    )
  }
  function price(line) {
    if (!valid(line)) throw Error('Revisá las opciones')
    const item = index.get(line.id)
    let unit = item.price
    const details = []
    fields(item).forEach(({ values, label }, i) => {
      const names = line.picks[i].map((v) => {
        unit += values[v].extra
        return values[v].name
      })
      if (names.length) details.push(label + ' · ' + names.join(', '))
    })
    return { unit, total: unit * line.qty, detail: details.join(' / '), name: item.name }
  }
  const total = (lines) => lines.reduce((sum, line) => sum + price(line).total, 0)
  // El buscador trabaja con palabras de la carta aprobada. No infiere aptitud alimentaria.
  const vocabulary = products.map((item) => {
    const words = normalized(
      [
        item.name,
        item.desc,
        item.group === 'sin-cafe' ? '' : item.category,
        ...fields(item).flatMap((f) => [f.name, ...f.values.map((v) => v.name)]),
      ].join(' '),
    ).split(' ')
    return { item, words, name: normalized(item.name) }
  })
  function lookup(query) {
    let q = normalized(query)
      .replace(/\bpromocion(?:es)?\b/g, 'promos')
      .replace(/\bcapp?u(?:ch|cc?)inos?\b/g, 'cappuccino')
    // Variantes habituales de la carta. No quitar la s de palabras arbitrarias.
    q = q
      .replace(/\b(alfajor|budin|toston)es\b/g, '$1')
      .replace(
        /\b(roll|latte|chipa|scone|focaccia|tostado|cookie|licuado|limonada|cafe|pack|espresso|americano|cortado|bebida|frio|caliente)s\b/g,
        '$1',
      )
      .replace(/\b(?:combos?|promos?)\b/g, 'promos')
      .replace(/\bexpreso\b/g, 'espresso')
      .replace(/\b(?:mocha|moka)\b/g, 'mocca')
      .replace(/\b(?:iced|helado)\b/g, 'frio')
      .replace(/\b(?:fria|frias)\b/g, 'frio')
      .replace(/\bfocacia\b/g, 'focaccia')
      .replace(/\b(?:bebida|bebidas) (frio|caliente)\b/g, '$1')
    const inCategory = /\bsin cafe\b/.test(q)
    const still = /\bsin gas\b/.test(q)
    const sparkling = /\bcon gas\b/.test(q)
    q = q
      .replace(/\bsin cafe\b/g, ' ')
      .replace(/\b(?:sin|con) gas\b/g, ' ')
      .trim()
    if (
      /\b(sin|alerg\w*|celiac\w*|gluten|vegan\w*|intoleran\w*|apto\w*|apta\w*|trazas?|lactosa|tacc|anafil\w*|contaminacion cruzada|libres? de|no puedo (?:comer|tomar|consumir)|no (?:como|tomo|consumo|tolero)|evitar|evito)\b/.test(
        q,
      )
    )
      return { list: [], kind: 'consult' }
    const tokens = q
      .split(' ')
      .filter((t) => t && !['de', 'con', 'y', 'del', 'la', 'el'].includes(t))
    if (!tokens.length && !inCategory && !still && !sparkling) return { list: [], kind: 'empty' }
    const milkCoffee = tokens.includes('cafe') && tokens.includes('leche')
    const list = vocabulary
      .filter(({ item, words, name }) => {
        if (inCategory && item.group !== 'sin-cafe') return false
        if (still && !name.includes('sin gas')) return false
        if (sparkling && !name.includes('con gas')) return false
        if (
          milkCoffee &&
          (!['caliente', 'frio'].includes(item.group) || !item.options.includes('leche'))
        )
          return false
        return tokens.every((token) =>
          words.some((word) => (token === 'te' ? word === token : word.startsWith(token))),
        )
      })
      .sort((a, b) => Number(b.name === q) - Number(a.name === q))
      .map((x) => x.item)
    return { list, kind: milkCoffee ? 'milk' : inCategory ? 'category' : 'match' }
  }
  const search = (query) => lookup(query).list
  // Agrupar únicamente unidades idénticas, sin alterar variantes ni superar 99 por línea.
  function addLine(lines, record) {
    if (!valid(record)) throw Error('Revisá las opciones y cantidades.')
    const target = lines.findIndex(
      (line) =>
        line.id === record.id &&
        line.qty + record.qty <= 99 &&
        JSON.stringify(line.picks) === JSON.stringify(record.picks),
    )
    if (target >= 0)
      return lines.map((line, i) => (i === target ? { ...line, qty: line.qty + record.qty } : line))
    return lines.length < 150 ? [...lines, record] : null
  }
  // Al editar, conservar la posición salvo que la variante coincida con otra línea.
  function editLine(lines, index, record) {
    if (!Number.isInteger(index) || lines[index]?.id !== record.id) throw Error('Artículo inválido')
    const others = lines.filter((_, i) => i !== index)
    const next = addLine(others, record)
    return next.length === others.length ? next : lines.map((v, i) => (i === index ? record : v))
  }
  // Mantener la composición elegida. La conversión es voluntaria y se puede deshacer.
  function bundle(lines) {
    const available = lines.map((v) => ({ ...v }))
    const take = (ids) => {
      const row = available.find((v) => v.qty && ids.includes(v.id))
      if (row) row.qty--
      return row
    }
    const finish = (id, picks) => {
      const promotion = index.get(id)
      const record = { id, qty: 1, picks }
      if (!promotion || !valid(record)) return null
      const next = [...available.filter((v) => v.qty), record]
      const saving = total(lines) - total(next)
      if (saving > 0 && next.length <= 150)
        return { promotion, next, saving, detail: price(record).detail }
      return null
    }
    const flavours = [145, 68, 67]
    const count = available.reduce((n, v) => (flavours.includes(v.id) ? n + v.qty : n), 0)
    if (count >= 2) {
      const size = count >= 4 ? 4 : 2
      const picks = Array.from({ length: size }, () => [flavours.indexOf(take(flavours).id)])
      return finish(size === 4 ? 148 : 149, picks)
    }
    const rolls = [70, 173]
    const roll = take(rolls)
    const drink = take([89, 103])
    if (roll && drink)
      return finish(drink.id === 89 ? 134 : 157, [[...drink.picks[0]], [rolls.indexOf(roll.id)]])
    return null
  }
  function suggestion(lines) {
    for (const offer of source.pairs) {
      const promotion = index.get(offer.promotion)
      const rest = lines.map((line) => ({ ...line }))
      const matched = offer.components.every((id) => {
        const line = rest.find((v) => v.id === id && v.qty > 0 && v.picks.length === 0)
        if (line) line.qty--
        return !!line
      })
      if (!matched || promotion.options.length) continue
      const next = [...rest.filter((v) => v.qty), { id: promotion.id, picks: [], qty: 1 }]
      const saving = total(lines) - total(next)
      if (saving > 0 && next.length <= 150) return { next, saving, promotion }
    }
    return bundle(lines)
  }
  return {
    products,
    index,
    fields,
    valid,
    price,
    total,
    search,
    lookup,
    addLine,
    editLine,
    suggestion,
  }
}

export function openOrder(menu, version, storage) {
  const key = 'vaga.carta.3'
  const empty = () => ({ mode: null, lines: [] })
  const modes = ['pickup', 'delivery', 'local', null]
  let state = empty(),
    notice = '',
    saved = false
  const clean = ({ id, qty, picks }) => ({ id, qty, picks: picks.map((options) => [...options]) })
  function check(data) {
    return (
      data &&
      modes.includes(data.mode) &&
      Array.isArray(data.lines) &&
      data.lines.length <= 150 &&
      data.lines.every(menu.valid)
    )
  }
  try {
    const raw = storage.getItem(key)
    saved = true
    if (raw) {
      if (raw.length > 65536) throw Error('invalid')
      const data = JSON.parse(raw)
      if (data.version !== version || !check(data)) throw Error('invalid')
      state = { lines: data.lines.map(clean), mode: data.mode }
      if (data.hadText)
        notice =
          'Conservamos tu selección. Por privacidad, volvé a escribir las aclaraciones o la esquina.'
    } else if (storage.getItem('vaga.pedido.2'))
      notice = 'Actualizamos la carta. Volvé a elegir los productos de tu pedido anterior.'
  } catch {
    if (saved) {
      // Descartar una copia inválida o de otra edición en vez de revivirla más tarde.
      try {
        storage.removeItem(key)
      } catch {
        saved = false
      }
      notice = 'No pudimos recuperar tu selección. Revisá el pedido antes de continuar.'
    } else {
      notice =
        'El navegador no permite guardar este pedido. Si recargás la página se perderá la selección.'
    }
  }
  function save(next, hadText = false) {
    if (!check(next)) throw Error('Revisá las opciones y cantidades.')
    state = next.lines.length ? { mode: next.mode, lines: next.lines.map(clean) } : empty()
    try {
      if (!state.lines.length) storage.removeItem(key)
      else storage.setItem(key, JSON.stringify({ version, ...state, hadText: !!hadText }))
      saved = true
      notice = ''
    } catch {
      saved = false
      try {
        storage.removeItem(key)
      } catch {}
      notice =
        'El navegador no permite guardar este pedido. Si recargás la página se perderá la selección.'
    }
  }
  return {
    get data() {
      return structuredClone(state)
    },
    get saved() {
      return saved
    },
    get notice() {
      return notice
    },
    save,
  }
}

export function nationalPhone(whatsapp) {
  if (typeof whatsapp !== 'string' || !/^5989[0-9]{7}$/.test(whatsapp))
    throw Error('Revisar número de WhatsApp')
  return '0' + whatsapp.slice(3, 5) + ' ' + whatsapp.slice(5, 8) + ' ' + whatsapp.slice(8)
}

// La consulta nunca incorpora el texto del buscador, las notas ni el resto de la compra.
export function ingredientQuestion(menu, record) {
  const item = menu.index.get(record.id)
  const detail = menu.valid(record) ? menu.price(record).detail : ''
  return [
    '¡Hola, VAGA! Antes de pedir, quería consultar por ' +
      item.name +
      (detail ? ' (' + detail + ')' : '') +
      '.',
    '¿Qué ingredientes lleva? ¿Puede entrar en contacto con otros alimentos durante la preparación?',
  ].join('\n')
}

export const allergyNotice =
  'Si tenés una alergia, consultanos antes de pedir sobre los ingredientes y el posible contacto con otros alimentos durante la preparación.'

// Solo usamos el subtotal final de productos. El reparto en la zona es gratuito.
export function missingForDelivery(subtotal, policy) {
  if (
    !Number.isSafeInteger(policy?.minimum) ||
    policy.minimum <= 0 ||
    !Number.isSafeInteger(subtotal) ||
    subtotal < 0
  )
    throw Error('Revisá el mínimo de envío y el subtotal.')
  return Math.max(0, policy.minimum - subtotal)
}

export function weekdays(days) {
  const names = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
  const labels = days.map((d) => names[d])
  if (days.length > 2 && days.every((d, i) => d === days[0] + i))
    return labels[0] + ' a ' + labels.at(-1)
  return new Intl.ListFormat('es-UY').format(labels)
}

export function deliveryTerms(local) {
  const { radiusMeters, minimum, days } = local.delivery
  if (local.delivery.fee !== 0) throw Error('Revisar condiciones del envío')
  const km = (radiusMeters / 1000).toLocaleString('es-UY')
  return (
    'De ' +
    weekdays(days) +
    ' hacemos envíos gratis a pie hasta ' +
    km +
    ' km de ' +
    local.landmark +
    '. Mínimo de compra ' +
    formatMoney(minimum) +
    '.'
  )
}

// Un campo libre no debe generar líneas que parezcan productos o totales del sistema.
export function customerText(value) {
  return value
    .replace(
      /[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/gu,
      ' ',
    )
    .replace(/\s+/gu, ' ')
    .trim()
}

export function summary(menu, { lines, mode }, local, corner = '', notes = '') {
  if (!lines.length || !['local', 'pickup', 'delivery'].includes(mode))
    throw Error('Elegí una modalidad.')
  corner = customerText(corner)
  notes = customerText(notes)
  const delivery = mode === 'delivery'
  const subtotal = menu.total(lines)
  if (delivery && missingForDelivery(subtotal, local.delivery))
    throw Error('No se alcanza el mínimo de compra para envío.')
  const intro = {
    local: 'para consumir en el local',
    pickup: 'para retirar en VAGA · ' + local.street + ' ' + local.number,
    delivery: delivery ? 'para consultar envío a pie (' + weekdays(local.delivery.days) + ')' : '',
  }[mode]
  return [
    mode === 'local' ? 'VAGA · En el local' : '¡Hola, VAGA! Mi pedido ' + intro,
    ...lines.map((line) => {
      const { name, detail, total } = menu.price(line)
      return (
        line.qty + ' × ' + name + (detail ? ' (' + detail + ')' : '') + ' · ' + formatMoney(total)
      )
    }),
    delivery && deliveryTerms(local),
    'Total estimado ' + formatMoney(subtotal) + ' UYU',
    delivery && corner.trim() ? 'Esquina de referencia · ' + corner.trim() : '',
    notes.trim() ? 'Aclaraciones · ' + notes.trim() : '',
    mode !== 'local' &&
      (delivery
        ? '¿Me confirman disponibilidad, zona, total y horario?'
        : '¿Me confirman disponibilidad, total y horario?'),
  ]
    .filter(Boolean)
    .join('\n')
}
export function localStatus(local, date) {
  if (!local.hours?.live) return ''
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: local.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((x) => [x.type, x.value]),
  )
  const day = new Date(Date.UTC(+parts.year, parts.month - 1, parts.day))
  const now = parts.hour + ':' + parts.minute
  for (let offset = 0; offset < 15; offset++, day.setUTCDate(day.getUTCDate() + 1)) {
    if (
      !local.hours.days.includes(day.getUTCDay()) ||
      local.closedDates.includes(day.toISOString().slice(0, 10))
    )
      continue
    if (!offset && now >= local.hours.start && now < local.hours.end)
      return 'Abierto según horario · hasta las ' + local.hours.end
    if (!offset && now >= local.hours.end) continue
    const next =
      offset === 0
        ? 'hoy'
        : offset === 1
          ? 'mañana'
          : 'el ' + day.toLocaleDateString('es-UY', { weekday: 'long', timeZone: 'UTC' })
    return 'Próxima apertura prevista ' + next + ' a las ' + local.hours.start
  }
  return 'Consultá los horarios especiales'
}
