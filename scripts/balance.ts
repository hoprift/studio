import {readFile} from 'node:fs/promises'
import * as Kern from '@kern/runtime'

// Data only. Never import generated scripts into the Studio process.
const args=process.argv.slice(2)
const path=args.find(arg=>!arg.startsWith('--'))
const target=args.find(arg=>arg.startsWith('--target='))?.slice(9)
const definition=path?Kern.parseGame(JSON.parse(await readFile(path,'utf8'))):Kern.generateScenario('Sammle drei Kristalle')
if(definition.world!=='arena')throw Error('Use an arena definition')
const kern=await Kern.init(await readFile(new URL(import.meta.resolve('@kern/runtime/wasm'))))
const options={seeds:[1,17,29],strategies:['rush','careful','collector']} satisfies Kern.BalanceOptions
const tuned=target===undefined?undefined:Kern.optimizeScenario(kern,definition,Number(target||'NaN'),options)
const report=tuned?.baseline??Kern.evaluateBalance(kern,definition,options)
const proposal=tuned&&{accepted:tuned.accepted,change:tuned.change,definition:tuned.definition,
    before:tuned.before.winRate,after:tuned.after.winRate,playability:Kern.checkPlayability(kern,tuned.definition)}
console.log(JSON.stringify({title:definition.title,playability:Kern.checkPlayability(kern,definition),...report,proposal},null,2))
