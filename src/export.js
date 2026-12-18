import { isTraitCountKey } from './rarity.js'

const FORMULA_START = /^[=+\-@\t\r]/
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/

const round = (value, digits) => Number(value.toFixed(digits))

const slugOf = (name) => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  return slug || 'collection'
}

const csvCell = (value) => {
  const text = value === null || value === undefined ? '' : String(value)
  const formula = FORMULA_START.test(text) && !PLAIN_NUMBER.test(text)
  const safe = formula ? `'${ text }` : text

  return /[",\n\r]/.test(safe) ? `"${ safe.replaceAll('"', '""') }"` : safe
}

const download = (name, type, text) => {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')

  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const isTraitCount = (trait) => isTraitCountKey(trait.typeKey)

const isOwnTrait = (trait) => !trait.missing && !isTraitCount(trait)

const traitCountOf = (entry) => Number(entry.traits.find(isTraitCount).value)

export const toCsv = (types, ranked) => {
  const header = ['rank', 'number', 'name', 'mint', 'score', ...types.map((type) => type.label)]

  const rows = ranked.map((entry) => [
    entry.rank,
    entry.item.number,
    entry.item.name,
    entry.item.mint,
    round(entry.score, 4),
    ...entry.traits.map((trait) => (trait.missing ? '' : trait.value))
  ])

  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}

export const toJson = (name, method, ranked) => {
  const items = ranked.map((entry) => ({
    rank: entry.rank,
    number: entry.item.number,
    name: entry.item.name,
    mint: entry.item.mint,
    image: entry.item.image?.startsWith('blob:') ? null : entry.item.image,
    score: round(entry.score, 6),
    traitCount: traitCountOf(entry),
    traits: entry.traits.filter(isOwnTrait).map((trait) => ({
      type: trait.type,
      value: trait.value,
      count: trait.count,
      percent: round(trait.percent, 2)
    }))
  }))

  return JSON.stringify({ name, method, size: ranked.length, items }, null, 2)
}

export const downloadCsv = (name, types, ranked) => {
  download(`${ slugOf(name) }-rarity.csv`, 'text/csv', toCsv(types, ranked))
}

export const downloadJson = (name, method, ranked) => {
  download(`${ slugOf(name) }-rarity.json`, 'application/json', toJson(name, method, ranked))
}
