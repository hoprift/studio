import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

// Forma is only required when regenerating the course.
const worlds = '../../agent-threejs-os/src/worlds/'
type Edit = {op:'add',coll:'blocks'|'markers',item:Record<string,unknown>}
const {emptyWorld,applyWorldEdits}: {
    emptyWorld(name:string,id:string):unknown
    applyWorldEdits(world:unknown,edits:Edit[]):unknown
} = await import(worlds+'schema.ts')
const {worldPack}: {
    worldPack(world:unknown,options:{kern:boolean,entries:unknown[],approved:()=>undefined}):Promise<{files:{name:string,data:Uint8Array}[]}>
} = await import(worlds+'export.ts')

const block = (id:string,x:number,z:number,width:number,depth:number):Edit => ({op:'add',coll:'blocks',
    item:{id,position:[x,0,z],size:[width,2,depth]}})
const world = applyWorldEdits(emptyWorld('Switchback','switchback'),[
    block('north',0,-15,60,2),block('south',0,15,60,2),
    block('west',-29,0,2,28),block('east',29,0,2,28),
    block('pier',-8,-9,4,10),block('bank',9,9,4,10),
    ...[-23,-15,0,19].map((x,i):Edit=>({op:'add',coll:'markers',item:{
        kind:i?'goal':'spawn',id:i?'gate'+i:'start',position:[x,0,0],
        yaw:i?0:Math.PI/2,...(i?{size:[3,3,7]}:{})}}))
])
const {files}=await worldPack(world,{kern:true,entries:[],approved:()=>undefined})
for(const {name,data} of files) {
    writeFileSync('player/public/course/'+name,data)
    if(name==='manifest.json') console.log(createHash('sha256').update(data).digest('hex'))
}
