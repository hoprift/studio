type Stats = { played: number; wins: number; best: number | null }
type Progress = {
    state: Record<string, unknown>
    revision: number
    inventory: string[]
    achievements: string[]
    stats: Stats
}

/** Local only. No lobby, social, session, cloud or result APIs. */
interface PreviewGame {
    readonly game: string
    readonly player: Readonly<{name:string,avatar:string}>
    readonly storage: Pick<Storage,'getItem'|'setItem'>
    progress(): Promise<Progress>
    /** Reuse the instance across rounds. Disposal permanently invalidates storage and progress. */
    dispose(): void
}
export function createPreviewGame({projectId}:{projectId:string}):PreviewGame {
    if(typeof projectId!=='string' || !projectId.trim())throw new TypeError('Preview requires a projectId')
    let items:Map<string,string>|null=new Map(), revision=0
    function active(){
        if(!items)throw Error('Preview disposed')
        return items
    }
    return {
        game:projectId,
        player:Object.freeze({name:'Preview',avatar:''}),
        storage:{
            getItem(key){return active().get(String(key))??null},
            setItem(key,value){
                key=String(key)
                value=String(value)
                if(active().get(key)===value)return
                active().set(key,value)
                revision++
            }
        },
        async progress(){
            return {
                state:Object.fromEntries(active()),revision,
                inventory:[],achievements:[],stats:{played:0,wins:0,best:null}
            }
        },
        dispose(){items=null}
    }
}
