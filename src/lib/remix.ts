import { course, packaged } from '../../player/definition'
import { parseProjects, type GameConfig } from './model'

// Only portable game settings travel in a link. Forma packages belong to their project.
export function remixLink(game:GameConfig) {
    if (game.codexSource || packaged(game.definition)) return
    const {title,playerMode,theme,mode,difficulty,definition} = game
    const url = new URL('/games', location.origin)
    if (import.meta.env.DEV && sessionStorage.getItem('studio.offline')==='1') url.search='local'
    url.hash='copy='+encodeURIComponent(JSON.stringify({title,playerMode,theme,mode,difficulty,seconds:definition?.seconds}))
    return url.href
}

export function sharedGame(hash:string):GameConfig | undefined {
    if (!hash.startsWith('#copy=') || hash.length>2048) return
    try {
        return portableGame(JSON.parse(decodeURIComponent(hash.slice(6))))
    } catch { return }
}

export function portableGame(value:unknown):GameConfig | undefined {
    try {
        const {title,playerMode,theme,mode,difficulty,seconds}=value as GameConfig & {seconds?:number}
        if (typeof title!=='string' || !title.trim() || title.length>48) return
        const config={title,playerMode,theme,mode,difficulty,definition:seconds===undefined?undefined:{...course,seconds}}
        const [game]=parseProjects(JSON.stringify([{...config,id:'shared',updated:0,runs:0,best:0}]))
        return {...config,playerMode:game.playerMode}
    } catch { return }
}
