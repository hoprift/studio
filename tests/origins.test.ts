// Studio and its isolated player have to name each other's configured origins.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'

const root = resolve(import.meta.dirname, '..')
const text = (dir: string) => readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(name => /\.(js|html)$/.test(name)).map(name => readFileSync(join(dir, name), 'utf8')).join('\n')

for (const [name, lobby, studio, preview] of [
    ['production', 'https://hoprift.com', 'https://studio.hoprift.com', 'https://preview.hoprift.com'],
    ['local', 'http://127.0.0.1:5189', 'http://127.0.0.1:5194', 'http://localhost:5197'],
]) test(name + ' Studio and player agree on their origins', async t => {
    const dir = mkdtempSync(join(tmpdir(), 'studio-origins-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    Object.assign(process.env, { BUILD_HOPRIFT_ORIGIN: lobby, BUILD_STUDIO_ORIGIN: studio, BUILD_PREVIEW_ORIGIN: preview })
    process.chdir(root)
    const options = (outDir: string) => ({ logLevel: 'error' as const, build: { outDir: join(dir, outDir), emptyOutDir: true } })
    await build({ root, configFile: resolve(root, 'vite.config.ts'), ...options('studio') })
    await build({ configFile: resolve(root, 'player.config.ts'), ...options('player') })
    const page = text(join(dir, 'studio')), player = text(join(dir, 'player'))
    for (const origin of [lobby, preview]) assert.ok(page.includes(origin), origin)
    assert.ok(player.includes(studio))
    assert.ok(!player.includes('ahsmus.com'), 'player only accepts messages from the configured Studio')
    assert.ok(!page.includes('https://preview.hoprift.ahsmus.com') && !page.includes('https://hoprift.ahsmus.com'))
})
