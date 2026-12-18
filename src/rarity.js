export const METHODS = {
  information: 'Information content (OpenRarity)',
  statistical: 'Statistical (rarity.tools)'
}

export const TRAIT_COUNT = 'Trait count'
export const MISSING_LABEL = 'Missing'

const TRAIT_COUNT_KEY = 'meta_trait:trait_count'
const EMPTY_VALUES = ['', 'none']

export const isTraitCountKey = (key) => key === TRAIT_COUNT_KEY

const keyOf = (text) => String(text ?? '').trim().toLowerCase()

const labelOf = (text) => String(text ?? '').trim()

const isClose = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b))

const byLabel = (a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })

const traitsOf = (item) => {
  const traits = new Map()

  for (const { type, value } of item.traits) {
    const typeKey = keyOf(type)

    if (!typeKey || typeKey === TRAIT_COUNT_KEY) continue

    traits.set(typeKey, {
      typeKey,
      type: labelOf(type),
      valueKey: keyOf(value),
      value: labelOf(value)
    })
  }

  const isFilled = (trait) => !EMPTY_VALUES.includes(trait.valueKey)
  const count = [...traits.values()].filter(isFilled).length

  traits.set(TRAIT_COUNT_KEY, {
    typeKey: TRAIT_COUNT_KEY,
    type: TRAIT_COUNT,
    valueKey: String(count),
    value: String(count)
  })

  return traits
}

const countTraits = (tokens) => {
  const types = new Map()

  for (const traits of tokens) {
    for (const trait of traits.values()) {
      const newType = { key: trait.typeKey, label: trait.type, values: new Map() }
      const type = types.get(trait.typeKey) ?? newType
      const newValue = { key: trait.valueKey, label: trait.value, count: 0 }
      const value = type.values.get(trait.valueKey) ?? newValue

      value.count += 1
      type.values.set(trait.valueKey, value)
      types.set(trait.typeKey, type)
    }
  }

  return types
}

const addMissing = (type, size) => {
  const present = [...type.values.values()].reduce((sum, value) => sum + value.count, 0)
  const missing = size - present

  if (missing > 0) type.values.set(null, { key: null, label: MISSING_LABEL, count: missing })
}

const sortedTypes = (types) => {
  const list = [...types.values()].map((type) => {
    const missing = type.values.get(null)
    const values = [...type.values.values()].filter((value) => value.key !== null).sort(byLabel)

    return { ...type, values: missing ? [...values, missing] : values }
  })

  const traitCount = list.filter((type) => type.key === TRAIT_COUNT_KEY)

  return [...list.filter((type) => type.key !== TRAIT_COUNT_KEY), ...traitCount]
}

const entropyOf = (types, size) => {
  let entropy = 0

  for (const type of types) {
    for (const { count } of type.values) {
      const share = count / size

      entropy -= share * Math.log2(share)
    }
  }

  return entropy || 1
}

export const analyse = (items) => {
  const size = items.length
  const tokens = items.map(traitsOf)
  const counted = countTraits(tokens)

  counted.forEach((type) => addMissing(type, size))

  const types = sortedTypes(counted)
  const entropy = entropyOf(types, size)

  const entries = items.map((item, index) => {
    const own = tokens[index]

    const traits = types.map((type) => {
      const trait = own.get(type.key)
      const valueKey = trait ? trait.valueKey : null
      const { label, count } = counted.get(type.key).values.get(valueKey)

      return {
        typeKey: type.key,
        type: type.label,
        valueKey,
        value: trait ? trait.value : label,
        missing: !trait,
        count,
        percent: (count / size) * 100
      }
    })

    const statistical = traits.reduce((sum, trait) => sum + size / trait.count, 0)
    const surprise = traits.reduce((sum, trait) => sum - Math.log2(trait.count / size), 0)
    const information = surprise / entropy
    const uniqueCount = traits.filter((trait) => !trait.missing && trait.count === 1).length

    return {
      item,
      traits,
      values: new Map(traits.map((trait) => [trait.typeKey, trait.valueKey])),
      scores: { statistical, information },
      uniqueCount
    }
  })

  return { size, types, entries }
}

const byNumber = (a, b) => {
  const numbers = (a.item.number ?? Infinity) - (b.item.number ?? Infinity)

  return numbers || a.item.name.localeCompare(b.item.name, undefined, { numeric: true })
}

const ORDERS = {
  statistical: (a, b) => b.scores.statistical - a.scores.statistical || byNumber(a, b),
  information: (a, b) => b.uniqueCount - a.uniqueCount
    || b.scores.information - a.scores.information
    || byNumber(a, b)
}

export const rank = (analysis, method) => {
  const sorted = [...analysis.entries].sort(ORDERS[method])
  const ranked = []

  sorted.forEach((entry, index) => {
    const score = entry.scores[method]
    const previous = ranked[index - 1]
    const tied = previous && isClose(previous.score, score)

    ranked.push({ ...entry, score, rank: tied ? previous.rank : index + 1 })
  })

  return ranked
}
