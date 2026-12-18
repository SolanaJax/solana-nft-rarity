import { readFileSync } from 'node:fs'

const COLOR = 0x61e3a5
const MAX_FIELDS = 25

const MARKETS = [
  ['Magic Eden', (mint) => `https://magiceden.io/item-details/${ mint }`],
  ['Tensor', (mint) => `https://www.tensor.trade/item/${ mint }`],
  ['Explorer', (mint) => `https://explorer.solana.com/address/${ mint }`]
]

const clip = (text, length) => (text.length > length ? `${ text.slice(0, length - 3) }...` : text)

export const loadRarity = (path) => {
  const rarity = JSON.parse(readFileSync(path, 'utf8'))

  if (!Array.isArray(rarity.items)) throw new Error(`${ path } is not a rarity export.`)

  return rarity
}

export const findNft = (rarity, query) => {
  const text = query.trim()
  const digits = text.replace(/^#\s*/, '')
  const lower = text.toLowerCase()

  if (/^\d+$/.test(digits)) return rarity.items.find((nft) => nft.number === Number(digits))

  return rarity.items.find((nft) => nft.mint === text)
    ?? rarity.items.find((nft) => nft.name.toLowerCase() === lower)
}

const traitField = (trait) => ({
  name: clip(trait.type, 256),
  value: clip(`${ trait.value || '(empty)' }\n${ trait.count } (${ trait.percent }%)`, 1024),
  inline: true
})

export const embedOf = (rarity, nft) => {
  const links = nft.mint
    ? MARKETS.map(([label, link]) => `[${ label }](${ link(nft.mint) })`).join('  ')
    : ''

  const rankLine = `Rank ${ nft.rank } of ${ rarity.size }, score ${ nft.score.toFixed(3) }`

  return {
    color: COLOR,
    title: clip(nft.name, 256),
    url: nft.mint ? MARKETS[0][1](nft.mint) : undefined,
    description: [rankLine, links].filter(Boolean).join('\n'),
    image: nft.image?.startsWith('https://') ? { url: nft.image } : undefined,
    fields: nft.traits.slice(0, MAX_FIELDS).map(traitField)
  }
}
