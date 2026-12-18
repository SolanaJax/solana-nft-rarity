import { numberFrom, safeImage } from './items.js'

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg)$/i
const SKIPPED_FILES = ['collection.json']

let objectUrls = []

const pathOf = (file) => file.webkitRelativePath || file.name

const baseOf = (path) => path.replace(/[?#].*$/, '').replace(/^.*\//, '').toLowerCase()

const stemOf = (path) => baseOf(path).replace(/\.[^.]+$/, '')

const isJson = (file) => {
  const skipped = SKIPPED_FILES.includes(file.name.toLowerCase())

  return /\.json$/i.test(file.name) && !skipped
}

const isRecord = (record) => {
  const isObject = record !== null && typeof record === 'object'

  return isObject && (Array.isArray(record.attributes) || Array.isArray(record.traits))
}

const recordsOf = (data) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items

  return [data]
}

const traitsOf = (record) => Array.isArray(record.attributes)
  ? record.attributes.map((attribute) => ({ type: attribute?.trait_type, value: attribute?.value }))
  : record.traits.map((trait) => ({ type: trait?.type, value: trait?.value }))

const imageFinder = (files) => {
  const byName = new Map()
  const urls = new Map()

  for (const file of files.filter((file) => IMAGE_FILE.test(file.name))) {
    byName.set(baseOf(file.name), file)
    byName.set(stemOf(file.name), file)
  }

  return (names) => {
    const file = names.map((name) => byName.get(name)).find(Boolean)

    if (!file) return null
    if (!urls.has(file)) urls.set(file, URL.createObjectURL(file))

    return urls.get(file)
  }
}

const numberOf = (record, name, stem, single) => {
  if (Number.isInteger(record.number)) return record.number

  const fromName = numberFrom(name)

  if (fromName !== null) return fromName
  if (Number.isInteger(record.edition)) return record.edition

  return single && /^\d+$/.test(stem) ? Number(stem) : null
}

const toItem = (record, path, index, single, findImage) => {
  const stem = stemOf(path)
  const name = String(record.name ?? '').trim() || stem
  const image = typeof record.image === 'string' ? record.image : ''
  const localNames = single ? [stem, baseOf(image)] : [baseOf(image)]
  const local = findImage(localNames.filter(Boolean))
  const mint = typeof record.mint === 'string' && record.mint ? record.mint : null

  return {
    id: `${ path }:${ index }`,
    name,
    number: numberOf(record, name, stem, single),
    mint,
    image: local ?? safeImage(image),
    thumb: local ?? safeImage(image),
    traits: traitsOf(record)
  }
}

const readFile = async (file) => {
  try {
    return JSON.parse(await file.text())
  } catch {
    return null
  }
}

export const loadFromFiles = async (fileList) => {
  objectUrls.forEach((url) => URL.revokeObjectURL(url))
  objectUrls = []

  const files = [...fileList]
  const findImage = imageFinder(files)
  const jsonFiles = files.filter(isJson)
  const parsed = await Promise.all(jsonFiles.map(readFile))
  const items = []

  let skipped = 0

  jsonFiles.forEach((file, fileIndex) => {
    const records = recordsOf(parsed[fileIndex]).filter(isRecord)
    const single = !Array.isArray(parsed[fileIndex]) && records.length === 1

    if (!records.length) skipped += 1

    records.forEach((record, index) => {
      items.push(toItem(record, pathOf(file), index, single, findImage))
    })
  })

  objectUrls = items.map((item) => item.image).filter((url) => url?.startsWith('blob:'))

  return { items, skipped }
}
