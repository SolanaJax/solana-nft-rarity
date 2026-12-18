# Solana NFT Rarity

- **Rank a collection:** paste a collection address (or the creator address for older
  collections) and every NFT in it is loaded from Solana mainnet and ranked by rarity.
- **Rank before you mint:** pick the metadata JSON files from your art generator instead. Images
  in the same folder show up in the gallery. Works with one file per NFT or one file with all of
  them.
- **Two methods:** information content, the way OpenRarity does it, or the statistical score
  that rarity.tools made popular. Switch between them at any time.
- **Browse:** filter by trait (with how many NFTs have each one), search by number, name or mint
  address, sort by rank or number, and open any NFT to see its traits, rank and links to
  Magic Eden, Tensor and the explorer.
- **Export:** CSV for spreadsheets, JSON for the Discord bot. An exported JSON file can be loaded
  back in.
- **Discord bot:** `/lookup 251` in your server replies with the NFT's image, rank and traits.

Everything runs in the browser. There is no server, and metadata files never leave your computer.

## Run locally

Needs Node 20.19 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:5173. Picking metadata files works right away. To load a collection from
chain, add a Helius key under **Settings**.

## Keys

- **Helius:** collections are loaded with the Helius DAS API (`getAssetsByGroup` and
  `getAssetsByCreator`). A free key from helius.dev works. The key is saved in your browser's
  local storage only, and Reset removes it. The URL is set in [src/helius.js](src/helius.js),
  only the key changes.

## How the score works

Every trait type counts, including two extra ones: a missing trait (an NFT with no hat has the
trait "Hat: Missing") and the number of traits an NFT has. Names and values are compared without
case or extra spaces, so "Red" and " red" are the same trait.

| Method | Score | Rank 1 |
|---|---|---|
| Information content | For each trait, how surprising it is: `-log2(share of NFTs with it)`. Added up, then divided by the collection's entropy so scores can be compared between collections | NFTs with the most one of one traits first, then the highest score |
| Statistical | For each trait, `1 / share of NFTs with it`. Added up | The highest score |

NFTs with the same score share a rank. Information content follows the OpenRarity rules, apart
from number values: OpenRarity skips those, this tool treats them as text.

The scoring lives in [src/rarity.js](src/rarity.js) and has no dependencies, so you can copy it
into another project.

## Metadata files

Any JSON file with an `attributes` list in the Metaplex shape works:

```json
{
  "name": "Test Ape #12",
  "image": "12.png",
  "attributes": [{ "trait_type": "Hat", "value": "Crown" }]
}
```

A file can also hold a list of these. `collection.json` and files without `attributes` are
skipped. An image is matched by the JSON file's name (`12.json` and `12.png`) or by the file name
in `image`. `ipfs://` and `ar://` links are opened through public gateways.

## Discord bot

The bot in [discord-bot/](discord-bot/) answers `/lookup` with an NFT's image, rank, score,
traits and market links. It reads the JSON file you export from the site, so it needs no key
other than its own.

1. Create an application in the Discord developer portal, then copy the bot token from "Bot".
2. Invite the bot to your server: in "OAuth2", tick "bot" and "applications.commands", then open
   the link it makes.
3. Export JSON from the site and save it as `discord-bot/rarity.json`.
4. Create `discord-bot/.env` with your token:

   ```sh
   DISCORD_TOKEN=your-bot-token
   ```

5. Start it:

   ```sh
   cd discord-bot
   npm install
   npm start
   ```

`/lookup` takes a number (`251` or `#251`), a full name or a mint address. Set `RARITY_FILE` in
`.env` to read the export from another path. The bot needs to run somewhere that stays on, like a
small server.

## Deploy

`npm run build` writes the site to `dist/`. Publish that folder on any static host.

Everything you publish is public. If you put a Helius key in [config.js](config.js), everyone can
see it, so restrict it to your domain in the Helius dashboard first.
