import {validLayout,type Layout} from './layout.ts'
import type { FormaPin, SceneOptions } from '@kern/runtime'

export const course = {
    schema:1, game:'markerRound', kern:'0.50.0' as '0.50.0'|'0.39.1'|'0.21.0',
    pin:{
        world:{id:'switchback',revision:0},
        manifestHash:'75ed559f122c741f621daf4b78a72af01a2671946649a9e3a389bc5873830f74',
        sourceHash:'d4154498287b898455dffe31b5a0dde80e35bd1be1f978930328ac90ab31c2fd',
        assets:{}
    } satisfies FormaPin,
    spawn:'start', goals:['gate1','gate2','gate3'], seconds:60 as number
} as const
export type Definition = typeof course | (Omit<typeof course,'pin'|'goals'> & {pin:FormaPin,goals:readonly string[]} & ({extra:boolean}|{layout:Layout}))
export const isWorld=(def?:Definition):def is Extract<Definition,{layout:Layout}>=>!!def && typeof def==='object' && 'layout' in def
export const packaged=(def?:Definition)=>isWorld(def)||isIsland(def)
export const isIsland=(def?:Definition):def is Extract<Definition,{extra:boolean}>=>!!def && typeof def==='object' && 'extra' in def

// Compare the entire allowlisted tree, independent of JSON object key order.
function matches(value:unknown, expected:unknown):boolean {
    if (value === expected) return true
    if (!value || !expected || typeof value !== 'object' || typeof expected !== 'object' ||
        Array.isArray(value)!==Array.isArray(expected)) return false
    return Object.keys(value).length===Object.keys(expected).length &&
        Object.entries(expected).every(([key,v])=>Object.hasOwn(value,key) &&
            matches((value as Record<string,unknown>)[key],v))
}
export function validDefinition(value:unknown):value is Definition {
    const seconds = (value as Definition)?.seconds
    const candidate=value as Definition
    const kern=candidate?.kern
    if(kern!==course.kern&&kern!=='0.39.1'&&kern!=='0.21.0')return false
    if(isWorld(candidate)){
        const {layout,pin}=candidate
        const hash=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
        if(!validLayout(layout)||!pin?.world||pin.world.id!=='studio'||!Number.isSafeInteger(pin.world.revision)||pin.world.revision<1||
            (seconds!==60&&seconds!==90)||!hash(pin.sourceHash)||!hash(pin.manifestHash))return false
        const assets=Object.fromEntries(layout.items.flatMap(i=>i.asset?[[i.asset.id,i.asset.revision]]:[]))
        const goals=layout.markers.slice(1).map((_,i)=>'gate'+(i+1))
        return matches(value,{...course,kern,seconds,layout,goals,pin:{world:{id:'studio',revision:pin.world.revision},manifestHash:pin.manifestHash,sourceHash:pin.sourceHash,assets}})
    }
    if(candidate && typeof candidate==='object' && isIsland(candidate)){
        const {pin,extra}=candidate
        const hash=/^[a-f0-9]{64}$/
        if(!pin || !pin.world || pin.world.id!=='marea'||!Number.isSafeInteger(pin.world.revision)||pin.world.revision<1||
           typeof extra!=='boolean'||(seconds!==60&&seconds!==90)||!hash.test(pin.manifestHash)||!hash.test(pin.sourceHash??'')||
           !pin.assets||Object.keys(pin.assets).length!==1||!Object.entries(pin.assets).every(([k,v])=>/^[a-f0-9-]{36}$/.test(k)&&v===1))return false
        return matches(value,{...course,kern,seconds,extra,pin:{world:{id:'marea',revision:pin.world.revision},
            manifestHash:pin.manifestHash,sourceHash:pin.sourceHash,assets:pin.assets}})
    }
    return (seconds===60 || seconds===90) && matches(value,{...course,kern,seconds})
}
export function rules(def:Definition):NonNullable<SceneOptions['markerRound']> {
    if (!validDefinition(def)) throw Error('Unsupported world or marker definition')
    return {countdownTicks:0,limitTicks:def.seconds*60,targetPoints:isWorld(def)?def.layout.target??def.goals.length:def.goals.length,ordered:isWorld(def)?def.layout.ordered??true:true,
        bindings:[{role:'spawn',id:def.spawn},...def.goals.map(id=>({role:'goal' as const,id,points:1}))]}
}
