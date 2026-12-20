import {readFile} from 'node:fs/promises'
import * as Kern from '@kern/runtime'

// Data only. Never import generated scripts into the Studio process.
const path=process.argv[2]
const definition=path?Kern.parseGame(JSON.parse(await readFile(path,'utf8'))):Kern.generateGame(Kern.planGame('Sammle drei Kristalle'))
if(definition.world!=='arena')throw Error('Use an arena definition')
const kern=await Kern.init(await readFile(new URL(import.meta.resolve('@kern/runtime/wasm'))))
const report=Kern.evaluateBalance(kern,definition,{seeds:[1,17,29],strategies:['rush','careful','collector']})
console.log(JSON.stringify({title:definition.title,playability:Kern.checkPlayability(kern,definition),...report},null,2))
