import assert from 'node:assert/strict'
import {revise,parseProjects} from '../src/lib/model.ts'
import {init,RESTART} from '@kern/runtime'
import {readFile} from 'node:fs/promises'
import {course,rules,validDefinition} from '../player/definition.ts'
import {createPreviewGame} from '../vendor/hoprift-sdk/game.ts'

const sdk=createPreviewGame({projectId:'test'})
sdk.storage.setItem('test','1')
assert.equal((await sdk.progress()).state.test,'1')
sdk.dispose()
await assert.rejects(sdk.progress())
assert.equal(validDefinition({...course,kern:'0.21.0'}),true)
assert.equal(validDefinition({...course,kern:'0.39.0'}),false)
const original={id:'saved',title:'Test',runs:0,best:0,updated:1,theme:'Ocean',difficulty:'Easy',mode:'collect',definition:course} as const
const saved=revise(original,{...original,definition:{...course,seconds:90}},'Longer')
const before=JSON.stringify(saved)
for(const bad of [{spawn:'unknown'},{goals:['gate1','gate1','gate3']},{seconds:0},
    {pin:{...course.pin,manifestHash:'0'.repeat(64)}},{url:'https://invalid/'},{script:'foo'}]) {
    assert.equal(validDefinition({...course,...bad}),false)
    const definition = {...course,...bad} as typeof course
    assert.throws(()=>rules(definition))
    const invalid={...saved,definition}
    assert.throws(()=>revise(saved,invalid,'Invalid'))
    assert.throws(()=>parseProjects(JSON.stringify([invalid])))
    assert.equal(JSON.stringify(saved),before)
}
assert.equal(validDefinition({...course,kern:'0.39.1'}),true)
assert.equal(validDefinition({...course,kern:'0.49.0'}),false)
const kern=await init(await readFile(new URL(import.meta.resolve('@kern/runtime/wasm'))))
assert.equal(kern.version,course.kern)
const root='player/public/course/'
const options={spawnId:course.spawn,fetch:async (url:RequestInfo|URL)=>new Response(new Uint8Array(await readFile(url instanceof Request?url.url:url)))}
await assert.rejects(kern.loadForma(root,{...course.pin,manifestHash:'0'.repeat(64)},options),/MANIFEST_HASH/)
await assert.rejects(kern.loadForma(root,course.pin,{...options,spawnId:'unknown'}),/SPAWN_UNKNOWN/)
const world=await kern.loadForma(root,course.pin,options)
const game=kern.open({scene:'forma',world,markerRound:rules(course)})
game.start()
assert(game.round)
function tick(n:number,y=0,actions=0) {
    for(let i=0;i<n;i++) game.frame(1/60,{x:0,y,actions})
}
tick(150,-1)
assert(game.actorPosition()[0]<-25 && game.actorPosition()[0]>-28,'west barrier')
tick(1,0,RESTART)
assert.equal(game.round.elapsed,0)
tick(60,1)
assert(game.actorPosition()[0]>-17)
assert.equal(game.round.score,1)
tick(140,1)
assert.equal(game.round.phase,'won')
assert.equal(game.round.score,3)
tick(1,0,RESTART)
assert.equal(game.round.score,0)
tick(3599)
assert.equal(game.round.phase,'running')
tick(1)
assert.equal(game.round.phase,'timeout')
game.dispose()
assert.equal(game.status,'disposed')
console.log('Kern passed')
