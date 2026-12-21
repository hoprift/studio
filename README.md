![Hoprift Studio — create and play browser games](docs/images/studio.svg)

# Hoprift Studio

Describe a game, try it in the live preview, then change the rules in chat. Studio is a React and TypeScript editor for [Hoprift](https://hoprift.ahsmus.com/). Open **Go to Studio** from your profile or [run it locally](#run-locally) without an account.

[![Studio chat changing Woodland Stars from a forest to a harder ocean round beside the playable preview](docs/images/editor.png)](docs/images/editor.png)

## Repository layout

- [src/main.tsx](src/main.tsx) mounts React. [App](src/App.tsx) handles sign-in and [Studio](src/Studio.tsx) manages projects and navigation.
- [src/components](src/components) contains Studio-specific UI and styles. The dropdown, delete dialog, player avatar, 3D icons and theme come from `@hoprift/components`. Edit them in the sibling `Components` repository and run `npm run sync -- Studio` there to refresh the vendored package and lockfile.
- [src/lib](src/lib) handles project data, sessions, storage and prompts.
- [player](player) is the isolated Vite app for the preview. It has its own entry point and public assets.
- [scripts](scripts) contains development servers and asset generators. [tests](tests) contains the browser tests and fixtures.

## Run locally

Use Node.js 24.2 or newer and npm. The standard build includes the private packages and the Switchback test world.

```sh
npm ci
npm run dev
```

Open [local Studio](http://127.0.0.1:5194/?local). The development server also starts the isolated player on port 5195. To leave local mode, visit the [regular entry point](http://127.0.0.1:5194/). Account development requires the platform on port 5189, auth on 5190 and the API on 5191.

1. Enter **Make a game where I collect stars in the forest** and choose **Create game**.
2. Select **Play** and move with the arrow keys or touch controls. Each round lasts 30 seconds.
3. Try **Switch to the ocean and make it harder** or **Dodge spikes**. Compare desktop and phone layouts in the preview.
4. Open **History** to restore an earlier configuration. Restoring adds a version and keeps the chat and scores. **Duplicate** starts a separate project with a fresh history.

The local editor recognizes English and German keywords for the title, theme, mode and difficulty. All chats in a project edit the same configuration. Use **Settings** to rename or delete a game.

## All games

Open **All games** in the sidebar or choose **Browse all games** on the dashboard. Search for a starter or a community game and choose **Copy to my projects**. Studio opens a new project with fresh history and scores. The three Hoprift originals have smaller Studio starters. Their standalone clients and multiplayer servers are outside the Studio project format.

- In **All games → My projects**, choose **Publish** to let signed-in users copy that saved version. New edits stay private until you publish again. **Unpublish** removes the listing. Existing copies remain independent.
- In project **Settings**, choose **Copy game link** to share a snapshot directly. Anyone with the link can copy it even after you remove a listing. Links contain only the title, gameplay settings and optional Switchback time limit.
- Sharing supports 2D games and Switchback. Project-specific Forma packages can be duplicated within your account. Marea needs the local Forma service or the account API.

Run `npm run test:gallery` for local copies and shared links. Set `STUDIO_INTEGRATION=1` for `npm test` with the built sibling Rust API, the platform bridge and disposable PostgreSQL.

## Project workflow

- **Build** applies local rules. **Ask** answers basic questions about the project without editing gameplay. Local requests cost zero tokens. Set `VITE_STUDIO_MODELS` to a comma-separated list of model IDs to display future options. They stay disabled until a Sandbox connection is available. Keep service tokens out of Vite variables.
- **Context** stores instructions in this browser for each project and account. Local 2D builds use recognized theme, difficulty and game mode preferences. Explicit requests override those defaults.
- Attach up to three images by dropping, pasting or selecting files. Images suggest colors. The camera button attaches a screenshot to the chat draft for review. The local editor cannot analyze screenshots or fix arbitrary errors. **Fix with AI** prepares an editable prompt.
- **Assets** collects artwork, renders, chat attachments and available Forma packages. **History** shows changes between saved versions. Play a version before restoring it or duplicating it. For older account Forma worlds, restore first. Preview images are cached in IndexedDB on this browser.
- Stop is available before a save is committed. A local Forma edit already in progress may write a revision. Studio keeps the previous game selected and uses the new revision number for subsequent writes. Account writes cannot be cancelled after submission. Regenerate runs the prompt against the current game. Local builds that leave the game unchanged keep the current checkpoint.

## Driving courses

**Switchback** uses a pinned Forma world and the Kern simulation. Open an existing Switchback project and press **Play**. Accelerate with ↑, reverse with ↓ and steer with ← and →, or hold the on-screen arrows. Pass all three gates in order. Change the time limit to 60 or 90 seconds in chat or **Settings**.

**Marea · Lantern Run** is in development. This preview requires a Studio checkout with `scripts/island-plugin.ts` and a neighboring [Forma](https://github.com/hoprift/forma) checkout with `tools/studio-local.ts`. Install Forma's dependencies in `../agent-threejs-os`. In local Studio, enter **Build an island with a village and a harbor**. Try **Add four lanterns at the pier** and use **History** to revisit the original six lights. The local Forma service stores world revisions under `~/.hoprift-studio/forma` by default. Set `STUDIO_FORMA_DATA` before starting Studio to choose another directory.

[The player definition](player/definition.ts) pins new Switchback rounds to Kern 0.50.0 (`@kern/runtime`). Archived 0.39.1 and 0.21.0 rounds use `@kern/marker` and `@kern/legacy-marker` respectively. Kern validates the package and runs `markerRound` at 60 Hz. The preview uses the in-memory Game SDK store.

Run `npm run balance -- arena.json --target=0.75` to compare a proposed arena adjustment against independent bot runs. The command prints the proposal without changing the input file.

The player and 2D preview share the Game SDK 1.9 direction controls. The player also uses its HUD bindings. Run `node ../hoprift-sdk/export.mjs . studio-controls` from Studio to refresh these controls independently of the Creator SDK 1.6.0 required by the worker.

For a two-player round on the same development machine, see [local rooms](docs/player-mode.md). Run `npm run test:rooms` to exercise the room in two isolated browser contexts. Run `npm run balance -- arena.json` to compare nine seeded runs of a Kern arena definition across three strategies. Omit the file to check the example. This command reads JSON only and prints the playability report, scores and win rate.

The Sandbox worker and its preview bundle `@kern/runtime` 0.50.0 from this checkout. After installing dependencies, run `node tests/generation.test.ts` to check the packaged WASM, generated arena, movement, restart, save and restore, bot win and replay. Rebuild the Sandbox worker and restart its preview after upgrading the package. This runtime pin is independent of the account API's marker rounds.

## Create and change worlds by prompt

Describe the world in Studio. Try “Create a desert world with an oasis and four gates in any order”. In chat, send “Two gates are enough to win”. For the mountain example, ask for a snowy mountain pass with pine trees. Play the preview with ↑ and use **History** to restore an earlier version.

Forma processes a limited set of commands and layouts until the language model is connected. Run `npm run test:world` and `npm run test:bend` for the prompt-only browser tests.

## Marea with a Hoprift account

Place Studio, hoprift, gameengine and agent-threejs-os next to each other. Install the npm dependencies in Studio, hoprift, gameengine/platform and agent-threejs-os. Use Node 25.8 or a compatible version with built-in SQLite. In gameengine/platform/api run `cargo build --locked`. The API reads `FORMA_ROOT` from its environment. Set it to the absolute path of agent-threejs-os when running the platform manually.

From Studio run `npm run test:island:account` with Docker running, the postgres:16-alpine image, Edge and Brave installed. Set BRAVE_PATH if necessary. Keep ports 5189–5191 and 5194–5195 free. The test sets FORMA_ROOT automatically, creates two temporary accounts in an isolated database, switches browsers, checks version history, deletion and isolation and plays after restoring a PostgreSQL dump into a fresh database. Test accounts and backups disappear when the container stops.

For a manual run, sign in through Hoprift, then enter “Build an island with a village and a harbor” in Studio. Press **Play**, hold ↑ through three gates and use the chat to send “Add four lanterns at the pier”. These commands use the Marea template. The account API stores private project revisions and verified game packages. The separate `?local` mode uses browser storage and local Forma files.

## Storage and accounts

Local projects use the browser key `hoprift.studio.v1.offline` and retain up to 20 versions per project. Account mode keeps those projects separate. When the platform advertises `studioApi:1`, [the store](src/lib/store.ts) sends requests to `/api/studio/projects` through the platform bridge. Writes include a UUID and, for existing projects, the expected server version. Reload after a conflict. Failed writes stay in account mode.

Switching accounts cancels pending requests and clears the preview. The token button shows the plan and credit balance from `/api/me`. Editing costs no tokens. Usage counts play sessions across saved projects.

## Build and test

Stop the development servers before running the browser tests. They use Edge by default. Set `BRAVE_PATH` to another Chromium executable if needed.

```sh
npm run build
npm test
```

- `npm run typecheck` checks the apps, SDK, scripts and tests in strict mode. The build runs this check first.
- `npm run test:workflow` exercises the editor in Edge, including screenshot attachments, project context, recovery from failed writes, version actions and stopping a delayed request.
- `npm test` exercises the account bridge fixture, local storage, version conflicts, account changes, navigation and gameplay. Set `$env:TEST_BUILD='1'` in PowerShell to test the built files offline with intercepted production URLs.
- In checkouts with the Marea preview, `npm run test:island` creates a temporary island, restarts the server, edits the lighting, plays both revisions and restores the original.
- For the Windows integration test, set `$env:STUDIO_INTEGRATION='1'` in a fresh PowerShell session and run `npm test`. It needs the platform bridge in `../hoprift`, the debug API in `../gameengine/platform/api/target/debug` and `pg` plus embedded PostgreSQL in `../gameengine/platform/node_modules`. Alternatively, point `PG_BIN` at the PostgreSQL binaries. The test creates a temporary database and two test accounts.

### Refresh bundled assets

- [vendor/hoprift-sdk](vendor/hoprift-sdk) uses the shared creator runtime. Run `node export.mjs ../Studio studio` from the Game SDK checkout. The player grants only in-memory storage.
- Run `npm run generate:course` from Studio to rebuild Switchback. Update pins in both Studio and the project API and preserve the package bytes across checkouts.
- Run `npm run generate:card` to regenerate the social card in `public/og.png`.

## Deployment

The Studio Vercel project builds from `main` in `hoprift/studio`. Serve `dist` at [Studio](https://studio.hoprift.ahsmus.com/) and deploy `dist-player` separately to `https://preview.hoprift.ahsmus.com`. [The player bridge](src/components/Player.tsx) expects a separate origin, locally `http://localhost:5195`.

Apply the CSP and referrer headers in `dist-player/vercel.json`, serve WebAssembly as `application/wasm` and keep account cookies off the preview domain. Both sides check the message origin and source window. The account bridge stays in Studio.
