import type {Layout} from '../../player/layout'
import {course,validDefinition,type Definition} from '../../player/definition'

export const islandPrompt=(text:string)=>/\b(insel|island)\b/i.test(text)&&/\b(hafen|harbou?r|port|dorf|village)\b/i.test(text)

async function request(project:string,params:object,signal?:AbortSignal){
    if(!import.meta.env.DEV||sessionStorage.getItem('studio.offline')!=='1') throw Error('Open local Studio to use Forma islands.')
    const name='hoprift.studio.offline.forma'
    const key=localStorage.getItem(name)??crypto.randomUUID()
    localStorage.setItem(name,key)
    const res=await fetch('/__studio/island',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({project,key,...params})})
    const data=await res.json()
    if(!res.ok)throw Error(data.error||'Forma unavailable')
    return data
}

export async function makeIsland(project:string,extra=false,edit?:{revision:number,base:number},signal?:AbortSignal):Promise<Definition>{
    const {pin}=await request(project,{action:edit?'edit':'create',extra,...edit},signal)
    const def={...course,pin,extra}
    if(!validDefinition(def))throw Error('Invalid island definition')
    return def
}

export const worldPrompt=(text:string)=>/frostpine|bergpass|snowy pass|schnee|alpine|mountain pass|copper bend|wüst|wuest|desert|oase|oasis|\b(welt|world|karte|map)\b/i.test(text)
export async function makeWorld(project:string,prior?:Layout,edit?:{revision:number,base:number},prompt?:string,signal?:AbortSignal){
    const data=await request(project,{action:edit?'edit':'create',layout:prior,prompt,...edit},signal)
    const pin=data.pin,layout:Layout=data.layout
    const def={...course,pin,layout,goals:layout.markers.slice(1).map((_,i)=>'gate'+(i+1))}
    if(!validDefinition(def))throw Error('Invalid Forma world')
    return def
}

export async function islandFiles(project:string,def:Definition){
    const {pin,files}=await request(project,{action:'read',revision:def.pin.world.revision,world:def.pin.world.id==='studio'?'studio':undefined})
    if(pin.manifestHash!==def.pin.manifestHash)throw Error('Island revision mismatch')
    return files as Record<string,string>
}
