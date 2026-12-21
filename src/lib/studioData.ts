import type {Project,Turn} from './model'
import type {Store} from './store'
import {versionsOf} from './model'

export type Generation={prompt:string,mode:'ask'|'build',model?:string,edit?:{turn:Turn,history:Turn[]}}
export type Activity={steps:string[],started:number,ended?:number,error?:string,cancelled?:boolean,tokens?:number}

function prefix(store:Store,p:Project) {
    return JSON.stringify([store.key,store.remote,p.id])
}
export function contextFor(store:Store,p:Project) {
    return localStorage.getItem('instructions:'+prefix(store,p)) ?? ''
}
export function saveContext(store:Store,p:Project,value:string) {
    const key='instructions:'+prefix(store,p)
    if(value) localStorage.setItem(key,value)
    else localStorage.removeItem(key)
}

export function answer(prompt:string,p:Project,context:string) {
    if(/multiplayer|singleplayer|mehrspieler|einzelspieler|player mode|spielermodus/i.test(prompt))
        return p.playerMode==='multiplayer' ? 'Multiplayer project. This preview supports one player only.' : 'Singleplayer project. The player mode is fixed.'
    if(/context|instruction|kontext|vorgaben/i.test(prompt)) return context || 'No project instructions yet. Add them in Context.'
    if(/token|cost|kosten/i.test(prompt)) return 'Local rules use 0 tokens. Your balance is shown in the header.'
    if(/version|checkpoint/i.test(prompt)) return 'Current version '+versionsOf(p)[0].number+'. Open History to play, duplicate or restore a checkpoint.'
    if(/controls?|steuerung|tasten|play|spiel/i.test(prompt)) return p.definition
        ? 'Use ↑ to accelerate, ↓ to reverse and ← or → to steer. Reach the gates in '+p.definition.seconds+' seconds.'
        : 'Move with the arrow keys or touch controls. '+(p.mode==='collect'?'Collect stars':'Avoid spikes')+' for 30 seconds.'
    const state=p.definition ? p.definition.goals.length+' gates · '+p.definition.seconds+' seconds' : [p.theme,p.mode,p.difficulty].join(' · ')
    return p.title+' · '+state+'. Local Ask can explain controls, versions, tokens and project instructions. Free-form answers require a connected model.'
}

// Screenshots are a disposable per-account cache. Quota errors must never block saving a game.
let cache:Promise<IDBDatabase>|undefined
function database(){
    return cache??=new Promise<IDBDatabase>((resolve,reject)=>{
        const request=indexedDB.open('hoprift-studio-renders',1)
        request.onupgradeneeded=()=>request.result.createObjectStore('renders')
        request.onsuccess=()=>resolve(request.result)
        request.onerror=()=>reject(request.error)
    })
}
export async function getRender(store:Store,p:Project,n:number):Promise<string|undefined>{
    try {
        const db=await database()
        return await new Promise<string|undefined>((resolve,reject)=>{
            const r=db.transaction('renders').objectStore('renders').get([prefix(store,p),n])
            r.onsuccess=()=>resolve(r.result)
            r.onerror=()=>reject(r.error)
        })
    } catch {return undefined}
}
export async function saveRender(store:Store,p:Project,url:string,n=versionsOf(p)[0].number){
    try {
        const db=await database()
        const tx=db.transaction('renders','readwrite')
        const renders=tx.objectStore('renders')
        const key=prefix(store,p)
        renders.put(url,[key,n])
        if(!store.remote) {
            const oldest=versionsOf(p).at(-1)!.number
            if(oldest>1) renders.delete(IDBKeyRange.bound([key,0],[key,oldest],false,true))
        }
        await new Promise<void>((resolve,reject)=>{
            tx.oncomplete=()=>resolve()
            tx.onabort=()=>reject(tx.error)
        })
        window.dispatchEvent(new Event('studio-render'))
    } catch { /* The live render remains available. */ }
}
export async function clearProjectData(store:Store,p:Project){
    try {
        saveContext(store,p,'')
        const db=await database()
        const key=prefix(store,p)
        db.transaction('renders','readwrite').objectStore('renders').delete(IDBKeyRange.bound([key,0],[key,Infinity]))
    } catch { /* Cache unavailable */ }
}
