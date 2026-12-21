import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as Kern from '@kern/runtime'

// Sandbox bundles this exact entry point and WASM, independent of marker round pins.
const bytes=await readFile(new URL(import.meta.resolve('@kern/runtime/wasm')))
const kern=await Kern.init(bytes)
assert.equal(kern.version,'0.50.0')
for (const api of [Kern.createComponents,Kern.createNavigation,Kern.planNpc,Kern.createReplicaHost,Kern.createReplicaClient]) {
    assert.equal(typeof api,'function')
}
const definition=Kern.generateScenario('Sammle drei Kristalle')
const report=Kern.checkPlayability(kern,definition)
assert.ok(report.ok,JSON.stringify(report.issue))
for(const check of ['motion','restore','restart','determinism','objectives','replay']){
    assert.ok(report.checks.includes(check),check)
}
assert.equal(report.bot?.outcome,'won')
assert.equal(report.bot?.replay,true)
assert.equal(kern.playtest(definition).hash,report.bot?.hash)
const impossible=Kern.generateGame(Kern.planGame('Autorennen mit fünf Checkpoints in 3 Sekunden'))
assert.equal(Kern.checkPlayability(kern,impossible).issue?.code,'timeout')
const proposal=Kern.optimizeScenario(kern,impossible,1)
assert.ok(proposal.accepted&&proposal.after.winRate>proposal.before.winRate)
assert.ok(Kern.checkPlayability(kern,proposal.definition).ok)
assert.equal(impossible.seconds,3)
const balance=Kern.evaluateBalance(kern,definition,{seeds:[1,17,29],strategies:['rush','careful','collector']})
assert.equal(balance.runs.length,9)
assert.ok(balance.winRate>=0&&balance.winRate<=1)
