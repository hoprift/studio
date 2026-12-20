import {defineMultiplayer} from '../vendor/hoprift-controls/rooms.js'

export const roomRules=defineMultiplayer({id:'studio-drops',maxPlayers:2,mode:'versus',points:10,seconds:30,authority:'server'})
export const speeds={Easy:148, Normal:202, Hard:264}
export const palettes={
    Sunset:['#ff9bb5','#ffe184','#fa8070','#994c86'],
    Ocean:['#689aff','#83f8ef','#368fce','#1d538d'],
    Forest:['#7addbd','#f4ffa2','#4ab883','#22685d'],
}
export const floor=276

export function roundSettings(query:URLSearchParams){
    const mode=query.get('mode'),theme=query.get('theme'),difficulty=query.get('difficulty')
    if(!theme||!Object.hasOwn(palettes,theme)||!difficulty||!Object.hasOwn(speeds,difficulty)||
        (mode!=='collect'&&mode!=='dodge'))throw Error('Unsupported game')
    return {collect:mode==='collect',colors:palettes[theme as keyof typeof palettes],speed:speeds[difficulty as keyof typeof speeds]}
}
