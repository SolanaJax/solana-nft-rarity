import {
  ApplicationCommandOptionType,
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags
} from 'discord.js'
import { embedOf, findNft, loadRarity } from './lookup.js'

const { DISCORD_TOKEN, RARITY_FILE = 'rarity.json' } = process.env

const COMMAND = {
  name: 'lookup',
  description: 'Show the rarity rank and traits of an NFT',
  options: [
    {
      name: 'nft',
      description: 'Number, name or mint address, like 251 or #251',
      type: ApplicationCommandOptionType.String,
      required: true
    }
  ]
}

if (!DISCORD_TOKEN) {
  console.error('Set DISCORD_TOKEN in .env first.')
  process.exit(1)
}

const rarity = loadRarity(RARITY_FILE)
const client = new Client({ intents: [GatewayIntentBits.Guilds] })

client.once(Events.ClientReady, async (ready) => {
  await ready.application.commands.set([COMMAND])
  const loaded = `${ rarity.items.length } NFTs from ${ RARITY_FILE }`

  console.log(`Logged in as ${ ready.user.tag }, ${ loaded }.`)
})

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== COMMAND.name) return

  const query = interaction.options.getString('nft', true)
  const nft = findNft(rarity, query)

  if (!nft) {
    await interaction.reply({
      content: `No NFT found for "${ query }".`,
      flags: MessageFlags.Ephemeral,
      allowedMentions: { parse: [] }
    })

    return
  }

  await interaction.reply({ embeds: [embedOf(rarity, nft)] })
})

client.login(DISCORD_TOKEN)
