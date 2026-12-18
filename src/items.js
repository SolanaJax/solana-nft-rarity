const GATEWAYS = [
  [/^ipfs:\/\/(ipfs\/)?/i, 'https://ipfs.io/ipfs/'],
  [/^ar:\/\//i, 'https://arweave.net/']
]

export const safeImage = (url) => {
  if (typeof url !== 'string') return null

  const trimmed = url.trim()
  const gateway = GATEWAYS.find(([pattern]) => pattern.test(trimmed))

  if (gateway) return trimmed.replace(gateway[0], gateway[1])

  return /^(https?|blob):/i.test(trimmed) ? trimmed : null
}

export const numberFrom = (name) => {
  const tagged = [...name.matchAll(/#\s*(\d+)/g)].at(-1)
  const trailing = name.match(/(\d+)\s*$/)
  const digits = tagged?.[1] ?? trailing?.[1]

  return digits === undefined ? null : Number(digits)
}

export const collectionName = (items) => {
  const names = new Map()

  for (const { name } of items) {
    const prefix = name.split('#')[0].trim()

    if (prefix) names.set(prefix, (names.get(prefix) ?? 0) + 1)
  }

  const [top] = [...names].sort((a, b) => b[1] - a[1])

  return top ? top[0] : 'Collection'
}
