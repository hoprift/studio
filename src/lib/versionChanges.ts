import {isIsland,isWorld} from '../../player/definition.ts'
import type {GameConfig} from './model'

export function versionChanges(before:GameConfig,after:GameConfig) {
    const changes:string[]=[]
    if(before.codexSource!==after.codexSource)changes.push('Game script changed')
    function compare(name:string,from:string|number,to:string|number) {
        if(from!==to) changes.push(`${name}: ${from} → ${to}`)
    }
    compare('Title',before.title,after.title)
    compare('Theme',before.theme,after.theme)
    compare('Mode',before.mode,after.mode)
    compare('Difficulty',before.difficulty,after.difficulty)
    const a=before.definition,b=after.definition
    if(a && b) {
        compare('Time limit',a.seconds+'s',b.seconds+'s')
        if(isIsland(a) && isIsland(b)) compare('Extra lights',a.extra?'On':'Off',b.extra?'On':'Off')
        if(isWorld(a) && isWorld(b)) {
            compare('World',a.layout.name,b.layout.name)
            compare('Ground',a.layout.ground,b.layout.ground)
            compare('Objects',a.layout.items.length,b.layout.items.length)
            compare('Gates',a.goals.length,b.goals.length)
            compare('Gates to win',a.layout.target??a.goals.length,b.layout.target??b.goals.length)
            compare('Order',a.layout.ordered===false?'Any':'Fixed',b.layout.ordered===false?'Any':'Fixed')
        }
        if(a.pin.manifestHash!==b.pin.manifestHash) {
            changes.push(`Scene: r${a.pin.world.revision} → r${b.pin.world.revision}`)
        }
    }
    return changes
}
