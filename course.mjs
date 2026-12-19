import {emptyWorld,applyWorldEdits} from '../agent-threejs-os/src/worlds/schema.ts'
import {worldPack} from '../agent-threejs-os/src/worlds/export.ts'
import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const block = (id,x,z,width,depth) => ({op:'add',coll:'blocks',
    item:{id,position:[x,0,z],size:[width,2,depth]}})
const world = applyWorldEdits(emptyWorld('Switchback','switchback'),[
    block('north',0,-15,60,2),block('south',0,15,60,2),
    block('west',-29,0,2,28),block('east',29,0,2,28),
    block('pier',-8,-9,4,10),block('bank',9,9,4,10),
    ...[-23,-15,0,19].map((x,i)=>({op:'add',coll:'markers',item:{
        kind:i?'goal':'spawn',id:i?'gate'+i:'start',position:[x,0,0],
        yaw:i?0:Math.PI/2,...(i?{size:[3,3,7]}:{})}}))
])
const {files}=await worldPack(world,{kern:true,entries:[],approved:()=>undefined})
for(const {name,data} of files) {
    writeFileSync('player/public/course/'+name,data)
    if(name==='manifest.json') console.log(createHash('sha256').update(data).digest('hex'))
}
