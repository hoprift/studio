import assert from 'node:assert/strict'
import {parseProjects,revise,versionsOf} from '../src/lib/model.ts'

const legacy={id:'old',title:'Game',theme:'Ocean',mode:'collect',difficulty:'Easy',updated:1,runs:0,best:0}
const read=(extra:object)=>parseProjects(JSON.stringify([{...legacy,...extra}]))[0]
const solo=read({maxPlayers:8})
assert.equal(solo.playerMode,'singleplayer')
assert.equal(solo.maxPlayers,1)
assert.equal(versionsOf(solo)[0].config.maxPlayers,1)
assert.throws(()=>read({playerMode:'build'}))
const multi=read({playerMode:'multiplayer',maxPlayers:8})
assert.equal(multi.maxPlayers,undefined)
const edited=revise(multi,{...solo,title:'Edited'},'Rename')
assert.equal(edited.playerMode,'multiplayer')
assert(versionsOf(edited).every(v=>v.config.playerMode==='multiplayer' && v.config.maxPlayers===undefined))
assert.throws(()=>read({versions:edited.versions}))
