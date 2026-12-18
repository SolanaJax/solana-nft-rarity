import { $, el, store, stored } from './dom.js'
import { isTraitCountKey, METHODS, rank } from './rarity.js'

const PAGE_SIZE = 120

const METHOD_HINTS = {
  information: 'Adds up how surprising each trait is, the way OpenRarity does it. NFTs with a '
    + 'one of one trait rank first. Missing traits and the number of traits count as traits too.',
  statistical: 'Adds up 1 divided by the share of NFTs that have each trait. One very rare trait '
    + 'moves an NFT up a lot. Missing traits and the number of traits count as traits too.'
}

const MARKETS = [
  ['Magic Eden', (mint) => `https://magiceden.io/item-details/${ mint }`],
  ['Tensor', (mint) => `https://www.tensor.trade/item/${ mint }`],
  ['Explorer', (mint) => `https://explorer.solana.com/address/${ mint }`]
]

const savedMethod = stored('method')

const state = {
  name: '',
  analysis: null,
  rankings: new Map(),
  method: METHODS[savedMethod] ? savedMethod : 'information',
  filters: new Map(),
  search: '',
  sort: 'rarest',
  shown: PAGE_SIZE
}

const percentText = (percent) => `${ percent.toFixed(2) }%`

const byNumber = (a, b) => {
  const numbers = (a.item.number ?? Infinity) - (b.item.number ?? Infinity)

  return numbers || a.rank - b.rank
}

const ranked = () => {
  if (!state.rankings.has(state.method)) {
    state.rankings.set(state.method, rank(state.analysis, state.method))
  }

  return state.rankings.get(state.method)
}

const sorted = (list) => {
  if (state.sort === 'common') return [...list].reverse()
  if (state.sort === 'number') return [...list].sort(byNumber)

  return list
}

const matchesFilters = (entry) => [...state.filters].every(([typeKey, values]) => {
  return values.size === 0 || values.has(entry.values.get(typeKey))
})

const matchesSearch = (entry) => {
  const query = state.search.trim().toLowerCase()

  if (!query) return true

  const digits = query.replace(/^#/, '')
  const { name, number, mint } = entry.item

  if (mint?.toLowerCase() === query) return true
  if (/^\d+$/.test(digits)) return number === Number(digits)

  return name.toLowerCase().includes(query)
}

const isMatch = (entry) => matchesFilters(entry) && matchesSearch(entry)

const imageOf = (url, alt) => {
  const placeholder = el('div', { className: 'no-image', text: 'No image' })

  if (!url) return placeholder

  const image = el('img')

  image.src = url
  image.alt = alt
  image.loading = 'lazy'
  image.decoding = 'async'
  image.addEventListener('error', () => image.replaceWith(placeholder), { once: true })

  return image
}

const traitRow = (trait) => el('tr', {}, [
  el('td', { text: trait.type }),
  el('td', { className: trait.missing ? 'muted' : '', text: trait.value }),
  el('td', { text: `${ trait.count } (${ percentText(trait.percent) })` })
])

const openDetail = (entry) => {
  const { item } = entry
  const image = $('#detail-image')
  const url = item.image ?? item.thumb
  const size = state.analysis.size

  image.hidden = !url
  if (url) image.src = url
  else image.removeAttribute('src')

  $('#detail-name').textContent = item.name
  $('#detail-rank').textContent = `Rank ${ entry.rank } of ${ size }, `
    + `score ${ entry.score.toFixed(3) }`
  $('#detail-traits').replaceChildren(...entry.traits.map(traitRow))

  const marketLink = ([label, link]) => el('a', {
    className: 'button',
    text: label,
    href: link(item.mint)
  })

  const links = item.mint ? MARKETS.map(marketLink) : []

  $('#detail-links').replaceChildren(...links)
  $('#detail').showModal()
}

const card = (entry) => {
  const node = el('button', { className: 'nft' }, [
    imageOf(entry.item.thumb, entry.item.name),
    el('span', { className: 'name', text: entry.item.name }),
    el('span', { className: 'rank', text: `Rank ${ entry.rank }` })
  ])

  node.type = 'button'
  node.addEventListener('click', () => openDetail(entry))

  return node
}

const renderGrid = () => {
  const matches = sorted(ranked().filter(isMatch))
  const total = state.analysis.size
  const filtered = matches.length !== total

  $('#match-count').textContent = filtered
    ? `${ matches.length } of ${ total } NFTs match.`
    : `${ total } NFTs.`

  $('#grid').replaceChildren(...matches.slice(0, state.shown).map(card))
  $('#show-more').hidden = matches.length <= state.shown
  $('#clear-filters').hidden = ![...state.filters.values()].some((values) => values.size)
}

const onFilterChange = (typeKey, valueKey, checked, counter) => {
  const values = state.filters.get(typeKey) ?? new Set()

  if (checked) values.add(valueKey)
  else values.delete(valueKey)

  state.filters.set(typeKey, values)
  counter.textContent = values.size ? `${ values.size } picked` : ''
  state.shown = PAGE_SIZE
  renderGrid()
}

const filterGroup = (type) => {
  const counter = el('span', { className: 'picked' })

  const options = type.values.map((value) => {
    const box = el('input')

    box.type = 'checkbox'
    box.addEventListener('change', () => onFilterChange(type.key, value.key, box.checked, counter))

    return el('label', { className: 'check' }, [
      box,
      el('span', { className: value.key === null ? 'muted' : '', text: value.label }),
      el('span', { className: 'count', text: String(value.count) })
    ])
  })

  return el('details', { className: 'filter' }, [
    el('summary', {}, [el('span', { text: type.label }), counter]),
    el('div', { className: 'options' }, options)
  ])
}

const renderFilters = () => {
  state.filters = new Map()
  $('#filters').replaceChildren(...state.analysis.types.map(filterGroup))
}

const renderMethod = () => {
  $('#method').value = state.method
  $('#method-hint').textContent = METHOD_HINTS[state.method]
}

export const showCollection = (name, analysis) => {
  const traitTypes = analysis.types.filter((type) => !isTraitCountKey(type.key)).length

  state.name = name
  state.analysis = analysis
  state.rankings = new Map()
  state.shown = PAGE_SIZE

  $('#collection-name').textContent = name
  $('#collection-summary').textContent = `${ analysis.size } NFTs, ${ traitTypes } trait types.`
  $('#results').hidden = false

  renderMethod()
  renderFilters()
  renderGrid()
}

export const currentRanking = () => ({
  name: state.name,
  method: state.method,
  types: state.analysis.types,
  ranked: ranked()
})

export const setupGallery = () => {
  $('#method').append(...Object.entries(METHODS).map(([value, label]) => {
    const option = el('option', { text: label })

    option.value = value

    return option
  }))

  $('#method').addEventListener('change', (event) => {
    state.method = event.target.value
    store('method', state.method)
    renderMethod()
    renderGrid()
  })

  $('#sort').addEventListener('change', (event) => {
    state.sort = event.target.value
    renderGrid()
  })

  $('#search').addEventListener('input', (event) => {
    state.search = event.target.value
    state.shown = PAGE_SIZE
    renderGrid()
  })

  $('#show-more').addEventListener('click', () => {
    state.shown += PAGE_SIZE
    renderGrid()
  })

  $('#clear-filters').addEventListener('click', () => {
    renderFilters()
    renderGrid()
  })

  $('#detail-close').addEventListener('click', () => $('#detail').close())

  $('#detail').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close()
  })
}
