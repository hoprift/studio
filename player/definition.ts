import type { FormaPin, SceneOptions } from '@kern/runtime'

export const course = {
    schema:1, game:'markerRound', kern:'0.21.0',
    pin:{
        world:{id:'switchback',revision:0},
        manifestHash:'75ed559f122c741f621daf4b78a72af01a2671946649a9e3a389bc5873830f74',
        sourceHash:'d4154498287b898455dffe31b5a0dde80e35bd1be1f978930328ac90ab31c2fd',
        assets:{}
    } satisfies FormaPin,
    spawn:'start', goals:['gate1','gate2','gate3'], seconds:60 as number
} as const
export type Definition = typeof course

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
    return (seconds===60 || seconds===90) && matches(value,{...course,seconds})
}
export function rules(def:Definition):NonNullable<SceneOptions['markerRound']> {
    if (!validDefinition(def)) throw Error('Unsupported world or marker definition')
    return {countdownTicks:0,limitTicks:def.seconds*60,targetPoints:def.goals.length,ordered:true,
        bindings:[{role:'spawn',id:def.spawn},...def.goals.map(id=>({role:'goal' as const,id,points:1}))]}
}
