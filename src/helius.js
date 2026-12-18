import { safeImage, numberFrom } from './items.js'

const HELIUS_URL = 'https://mainnet.helius-rpc.com/'
const PAGE_SIZE = 1000
const RETRIES = 4
const SKIPPED_INTERFACES = ['FungibleAsset', 'FungibleToken', 'MplCoreCollection']

export const SOURCES = {
  collection: {
    label: 'Collection address',
    method: 'getAssetsByGroup',
    params: (address) => ({ groupKey: 'collection', groupValue: address })
  },
  creator: {
    label: 'Creator address',
    method: 'getAssetsByCreator',
    params: (address) => ({ creatorAddress: address, onlyVerified: true })
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const isNft = (asset) => !asset.burnt && !SKIPPED_INTERFACES.includes(asset.interface)

const call = async (key, method, params) => {
  const url = `${ HELIUS_URL }?api-key=${ encodeURIComponent(key) }`

  const request = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 'rarity', method, params })
  }

  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, request)
    const busy = response.status === 429 || response.status >= 500

    if (busy && attempt < RETRIES) {
      await sleep(1000 * 2 ** attempt)
      continue
    }

    const badKey = response.status === 401 || response.status === 403

    if (badKey) throw new Error('Helius did not accept the API key. Check it in settings.')
    if (!response.ok) throw new Error(`Helius answered with error ${ response.status }.`)

    const body = await response.json()

    if (body.error) throw new Error(`Helius: ${ body.error.message }`)

    return body.result
  }
}

const toItem = (asset) => {
  const { metadata = {}, links = {}, files = [] } = asset.content ?? {}
  const attributes = Array.isArray(metadata.attributes) ? metadata.attributes : []
  const name = String(metadata.name ?? '').trim() || asset.id
  const image = safeImage(links.image)

  return {
    id: asset.id,
    name,
    number: numberFrom(name),
    mint: asset.id,
    image,
    thumb: safeImage(files[0]?.cdn_uri) ?? image,
    traits: attributes.map((attribute) => ({
      type: attribute?.trait_type,
      value: attribute?.value
    }))
  }
}

export const loadFromChain = async (key, source, address, onProgress) => {
  const { method, params } = SOURCES[source]
  const items = []

  for (let page = 1; ; page += 1) {
    const result = await call(key, method, {
      ...params(address),
      page,
      limit: PAGE_SIZE,
      sortBy: { sortBy: 'id', sortDirection: 'asc' }
    })

    const assets = result?.items ?? []

    items.push(...assets.filter(isNft).map(toItem))
    onProgress(items.length)

    if (assets.length < PAGE_SIZE) return items
  }
}
