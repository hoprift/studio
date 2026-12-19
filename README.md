![Hoprift Studio — create and play browser games](docs/images/studio.svg)

# Hoprift Studio

Describe a game, try it in the live preview, then change the rules in chat. Studio is a React and TypeScript editor for [Hoprift](https://hoprift.ahsmus.com/). Open **Go to Studio** from your profile or [run it locally](#run-locally) without an account.

[![Studio chat changing Woodland Stars from a forest to a harder ocean round beside the playable preview](docs/images/editor.png)](docs/images/editor.png)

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

The local editor recognizes English and German keywords for the title, theme, mode and difficulty. Attach up to three images per message as color references. An explicit theme takes precedence. All chats in a project edit the same configuration. You can also edit it in **Settings**.

## Driving courses

**Switchback** uses a pinned Forma world and the Kern simulation. Open an existing Switchback project and press **Play**. Accelerate with ↑, reverse with ↓ and steer with ← and →, or hold the on-screen arrows. Pass all three gates in order. Change the time limit to 60 or 90 seconds in chat or **Settings**.

**Marea · Lantern Run** is in development. This preview requires a Studio checkout with `island-plugin.mjs` and a neighboring [Forma](https://github.com/hoprift/forma) checkout with `tools/studio-local.ts`. Install Forma's dependencies in `../agent-threejs-os`. In local Studio, enter **Build an island with a village and a harbor**. Try **Add four lanterns at the pier** and use **History** to revisit the original six lights. The local Forma service stores world revisions under `~/.hoprift-studio/forma` by default. Set `STUDIO_FORMA_DATA` before starting Studio to choose another directory.

[The player definition](player/definition.ts) pins Switchback revision 0 to Kern 0.21.0. Kern validates the package and runs `markerRound` at 60 Hz. The preview uses the in-memory Game SDK store.

## Storage and accounts

Local projects use the browser key `hoprift.studio.v1.offline` and retain up to 20 versions per project. Account mode keeps those projects separate. When the platform advertises `studioApi:1`, [the store](store.ts) sends requests to `/api/studio/projects` through the platform bridge. Writes include a UUID and, for existing projects, the expected server version. Reload after a conflict. Failed writes stay in account mode.

Switching accounts cancels pending requests and clears the preview. The token button shows the plan and credit balance from `/api/me`. Editing costs no tokens. Usage counts play sessions across saved projects.

## Build and test

Stop the development servers before running the browser tests. They use Edge by default. Set `BRAVE_PATH` to another Chromium executable if needed.

```sh
npm run build
npm test
```

- `npm test` exercises the account bridge fixture, local storage, version conflicts, account changes, navigation and gameplay. Set `$env:TEST_BUILD='1'` in PowerShell to test the built files offline with intercepted production URLs.
- In checkouts with the Marea preview, `npm run test:island` creates a temporary island, restarts the server, edits the lighting, plays both revisions and restores the original.
- For the Windows integration test, set `$env:STUDIO_INTEGRATION='1'` in a fresh PowerShell session and run `npm test`. It needs the platform bridge in `../hoprift`, the debug API in `../gameengine/platform/api/target/debug` and `pg` plus embedded PostgreSQL in `../gameengine/platform/node_modules`. Alternatively, point `PG_BIN` at the PostgreSQL binaries. The test creates a temporary database and two test accounts.

### Refresh bundled assets

- Run `node export.mjs ../Studio game` from the Game SDK checkout to refresh the bundled game export (currently 1.2.0).
- Run `node --import ../agent-threejs-os/node_modules/tsx/dist/loader.mjs course.mjs` from Studio to rebuild Switchback. Update pins in both Studio and the project API and preserve the package bytes across checkouts.
- Run `node social-card.mjs` to regenerate the social card in `public/og.png`.

## Deployment

The Studio Vercel project builds from `main` in `hoprift/studio`. Serve `dist` at [Studio](https://studio.hoprift.ahsmus.com/) and deploy `dist-player` separately to `https://preview.hoprift.ahsmus.com`. [The player bridge](Player.tsx) expects a separate origin, locally `http://localhost:5195`.

Apply the CSP and referrer headers in `dist-player/vercel.json`, serve WebAssembly as `application/wasm` and keep account cookies off the preview domain. Both sides check the message origin and source window. The account bridge stays in Studio.
