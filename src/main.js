import { HELIUS_KEY } from '../config.js'
import { $, el, setStatus, store, stored } from './dom.js'
import { downloadCsv, downloadJson } from './export.js'
import { loadFromFiles } from './files.js'
import { currentRanking, setupGallery, showCollection } from './gallery.js'
import { loadFromChain, SOURCES } from './helius.js'
import { collectionName } from './items.js'
import { analyse } from './rarity.js'

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const NO_HELIUS = 'Add a Helius API key in settings at the bottom first.'
const NOT_ADDRESS = 'That is not a Solana address.'
const NOTHING_ON_CHAIN = 'No NFTs found for this address. For older collections without a '
  + 'collection address, try the creator address.'
const NOTHING_IN_FILES = 'No NFT metadata found in these files.'
const LOAD_CONTROLS = '#chain-form button, #chain-form input, #chain-form select, input[type=file]'

let loading = false

const heliusKey = () => stored('heliusKey') || HELIUS_KEY

const masked = (key) => `${ key.slice(0, 4) }...${ key.slice(-4) }`

const setLoadStatus = (text, kind) => setStatus('#load-status', text, kind)

const busy = async (task) => {
  if (loading) return

  const controls = [...document.querySelectorAll(LOAD_CONTROLS)]

  loading = true
  controls.forEach((node) => { node.disabled = true })

  try {
    await task()
  } catch (error) {
    setLoadStatus(error.message || 'Something went wrong.', 'error')
  } finally {
    loading = false
    controls.forEach((node) => { node.disabled = false })
  }
}

const show = (items, empty, note = '') => {
  if (!items.length) {
    setLoadStatus(empty, 'error')

    return
  }

  showCollection(collectionName(items), analyse(items))

  const noTraits = items.filter((item) => !item.traits.length).length
  const noTraitsNote = noTraits ? `${ noTraits } of them have no traits.` : ''
  const parts = [`Loaded ${ items.length } NFTs.`, noTraitsNote, note].filter(Boolean)

  setLoadStatus(parts.join(' '), 'done')
}

const onChainSubmit = (event) => {
  event.preventDefault()

  const address = $('#chain-address').value.trim()
  const key = heliusKey()

  if (!key) {
    setLoadStatus(NO_HELIUS, 'error')
    $('#settings').open = true

    return
  }

  if (!ADDRESS.test(address)) {
    setLoadStatus(NOT_ADDRESS, 'error')

    return
  }

  busy(async () => {
    const onProgress = (count) => setLoadStatus(`Loading from Helius, ${ count } NFTs so far...`)

    onProgress(0)

    const items = await loadFromChain(key, $('#chain-source').value, address, onProgress)

    show(items, NOTHING_ON_CHAIN)
  })
}

const onFilesPicked = (event) => {
  const files = [...event.target.files]

  event.target.value = ''

  if (!files.length) return

  busy(async () => {
    setLoadStatus(`Reading ${ files.length } files...`)

    const { items, skipped } = await loadFromFiles(files)
    const note = skipped ? `Skipped ${ skipped } JSON files that aren't NFT metadata.` : ''

    show(items, NOTHING_IN_FILES, note)
  })
}

const setupSettings = () => {
  const showKey = () => {
    const saved = stored('heliusKey')

    const text = saved
      ? `Using your Helius key ${ masked(saved) }.`
      : HELIUS_KEY ? 'Using the Helius key from config.js.' : 'No Helius key saved.'

    setStatus('#helius-current', text)
  }

  $('#helius-form').addEventListener('submit', (event) => {
    event.preventDefault()

    const value = $('#helius-key').value.trim()

    if (!value) return

    $('#helius-key').value = ''
    store('heliusKey', value)
    showKey()
  })

  $('#helius-reset').addEventListener('click', () => {
    store('heliusKey', null)
    showKey()
  })

  showKey()
}

const setupLoad = () => {
  $('#chain-source').append(...Object.entries(SOURCES).map(([value, { label }]) => {
    const option = el('option', { text: label })

    option.value = value

    return option
  }))

  $('#chain-form').addEventListener('submit', onChainSubmit)
  $('#pick-files').addEventListener('change', onFilesPicked)
  $('#pick-folder').addEventListener('change', onFilesPicked)
}

const setupExport = () => {
  $('#export-csv').addEventListener('click', () => {
    const { name, types, ranked } = currentRanking()

    downloadCsv(name, types, ranked)
  })

  $('#export-json').addEventListener('click', () => {
    const { name, method, ranked } = currentRanking()

    downloadJson(name, method, ranked)
  })
}

setupLoad()
setupGallery()
setupExport()
setupSettings()
