import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as Kern from '@kern/runtime'

// Sandbox bundles this exact entry point and WASM, independent of marker round pins.
const bytes=await readFile(new URL(import.meta.resolve('@kern/runtime/wasm')))
const kern=await Kern.init(bytes)
assert.equal(kern.version,'0.40.0')
for (const api of [Kern.createComponents,Kern.createNavigation,Kern.planNpc,Kern.createReplicaHost,Kern.createReplicaClient]) {
    assert.equal(typeof api,'function')
}
const definition=Kern.generateGame(Kern.planGame('Sammle drei Kristalle'))
const report=kern.playtest(definition)
assert.equal(report.outcome,'won')
assert.equal(report.replay,true)
assert.equal(kern.playtest(definition).hash,report.hash)

const game=kern.gameplay(definition)
try {
    game.start()
    const first=game.step()
    assert.equal(first.state.phase,'running')
    assert.ok(first.transforms.count>0)
} finally {
    game.dispose()
}
