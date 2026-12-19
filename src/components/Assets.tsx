import { useEffect, useRef, useState } from 'react'
import { isWorld, packaged, type Definition } from '../../player/definition'
import { islandFiles } from '../lib/island'
import { versionsOf, type Project, type Version, type Turn } from '../lib/model'
import { request } from '../lib/session'
import type { Store } from '../lib/store'
import { getRender } from '../lib/studioData'
import { Cover } from './Cover'
import './assets.css'

type Props = {
    project: Project
    store: Store
    render?: string
    onUse: (src:string)=>void
    onPrompt: (turn:Turn)=>void
}

type ImageAsset = {name:string, src:string, detail:string}

function Lightbox({asset, onUse, onClose}:{
    asset:ImageAsset, onUse:Props['onUse'], onClose:()=>void
}) {
    const dialog = useRef<HTMLDialogElement>(null)
    useEffect(()=>{ dialog.current?.showModal() },[])
    const format = asset.src.slice(11,asset.src.indexOf(';')).replace('jpeg','jpg')
    return <dialog className="asset-lightbox" ref={dialog} onClose={onClose}
        aria-label={asset.name} onClick={e=>{ if(e.target===dialog.current) dialog.current.close() }}>
        <div>
            <div className="asset-row">
                <strong>{asset.name}</strong>
                <button aria-label="Close asset" onClick={()=>dialog.current?.close()}>✕</button>
            </div>
            <img src={asset.src} alt={asset.name}/>
            <p>{asset.detail}</p>
            <div className="asset-row">
                <a download={asset.name+'.'+format} href={asset.src}>Download {format.toUpperCase()}</a>
                <button onClick={()=>onUse(asset.src)}>Use in chat</button>
            </div>
        </div>
    </dialog>
}

function WorldAssets({definition, store, id, number}:{
    definition:Definition, store:Store, id:string, number:number
}) {
    const [files,setFiles] = useState<Record<string,string>>()
    const [failed,setFailed] = useState(false)
    const [open,setOpen] = useState(false)
    const [attempt,retry] = useState(0)
    const hash = definition.pin.manifestHash
    useEffect(()=>{
        if(!open) return
        let live = true
        setFailed(false)
        async function load() {
            const pack = store.remote
                ? (await request(store.code,'island',{id,hash})).files
                : await islandFiles(id,definition)
            if(!pack) throw Error()
            if(live) setFiles(Object.fromEntries(Object.entries(pack).filter(([name])=>name.endsWith('.glb'))))
        }
        load().catch(()=>{ if(live) setFailed(true) })
        return ()=>{ live=false }
    },[open,attempt,id,store,hash,definition])

    const counts = new Map<string,number>()
    if(isWorld(definition)) {
        for(const item of definition.layout.items) {
            const name = item.asset?.name ?? item.kind
            counts.set(name,(counts.get(name)??0)+1)
        }
    }
    const name = isWorld(definition) ? definition.layout.name : 'Marea'
    return <details onToggle={e=>setOpen(e.currentTarget.open)}>
        <summary>{name} · v{number}</summary>
        {[...counts].map(([label,count])=><div key={label} className="asset-row">
            <span>{label}</span><b>×{count}</b>
        </div>)}
        {failed ? <button onClick={()=>retry(i=>i+1)}>Couldn’t load 3D files. Retry</button>
        : !files ? <p role="status">Loading 3D files…</p>
        : !Object.keys(files).length ? <p>No 3D files available.</p>
        : Object.entries(files).map(([path,data])=><a key={path} className="asset-row"
            href={'data:model/gltf-binary;base64,'+data} download={name+'-v'+number+'-'+path.replaceAll('/','-')}>
            <span>{path}</span> <b>Download ↓</b>
        </a>)}
    </details>
}

export function Assets({project,store,render,onUse,onPrompt}:Props) {
    const [query,setQuery]=useState('')
    const [selected,select] = useState<ImageAsset>()
    const [cover,setCover] = useState<string>()
    const [versions,setVersions] = useState<Version[]>(()=>versionsOf(project))
    const [renders,setRenders] = useState<ImageAsset[]>([])
    const [failed,setFailed] = useState(false)
    const [attempt,retry] = useState(0)
    const svg = useRef<HTMLDivElement>(null)
    useEffect(()=>{
        const image = new Image()
        image.onload=()=>{
            const canvas = document.createElement('canvas')
            canvas.width=640
            canvas.height=320
            canvas.getContext('2d')!.drawImage(image,0,0,640,320)
            setCover(canvas.toDataURL('image/webp',.9))
        }
        const art = svg.current!.querySelector('svg')!.cloneNode(true) as SVGSVGElement
        art.style.width='640px'
        art.style.height='320px'
        image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art))
        return ()=>{ image.onload=null }
    },[project.theme,project.mode])
    useEffect(()=>{
        let live=true
        setFailed(false)
        store.versions(project).then(list=>{if(live) setVersions(list)})
            .catch(()=>{if(live) setFailed(true)})
        return ()=>{ live=false }
    },[project,store,attempt])
    useEffect(()=>{
        let seq=0
        async function refresh() {
            const current=++seq
            const results=await Promise.all(versions.map(async ({number,label})=>({
                src:await getRender(store,project,number).catch(()=>undefined),
                name:'Game render · v'+number, detail:label
            })))
            if(seq===current) setRenders(results.filter((item):item is ImageAsset=>!!item.src))
        }
        void refresh()
        window.addEventListener('studio-render',refresh)
        return ()=>{ seq++; window.removeEventListener('studio-render',refresh) }
    },[project,store,versions])

    const seen = new Set<string>()
    function unique({src}:ImageAsset) {
        if(!/^data:image\/(png|jpeg|webp);base64,/.test(src) || seen.has(src)) return false
        seen.add(src)
        return true
    }
    const artwork:ImageAsset[]=[]
    if(cover) artwork.push({name:'Cover art',src:cover,detail:project.title})
    if(render) artwork.push({name:'Current preview',src:render,detail:project.title})
    const generated = [...artwork,...renders].filter(unique)
    const turns = [...project.chat??[],...project.threads?.flatMap(thread=>thread.turns)??[]]
    const prompts = [...new Map(turns.filter(t=>t.prompt.toLowerCase().includes(query.trim().toLowerCase()))
        .map(t=>[t.prompt,t])).values()].reverse()
    const attachments = turns.flatMap(turn=>turn.images?.map(src=>({src,detail:turn.prompt,name:'Chat image'}))??[]).filter(unique)
    const worlds = new Map<string,Version>()
    for(const version of versions) {
        const def=version.config.definition
        if(def && packaged(def) && !worlds.has(def.pin.manifestHash)) worlds.set(def.pin.manifestHash,version)
    }
    function gallery(title:string,items:ImageAsset[]) {
        return <section>
            <h3>{title} <span>{items.length}</span></h3>
            <div className="asset-grid">{items.map((item,index)=>
                <button key={index} onClick={()=>select(item)} title={item.detail}>
                    <img loading="lazy" src={item.src} alt=""/>
                    <span>{item.name==='Chat image'? item.detail : item.name}</span>
                </button>)}</div>
        </section>
    }
    return <div className="project-assets">
        <div ref={svg} hidden><Cover {...project}/></div>
        {failed && <button onClick={()=>retry(i=>i+1)}>Couldn’t load previous versions. Retry</button>}
        {gallery('Artwork & renders',generated)}
        {worlds.size>0 && <section>
            <h3>Forma worlds <span>{worlds.size}</span></h3>
            {[...worlds].map(([hash,{config,number}])=><WorldAssets key={hash} definition={config.definition!}
                store={store} id={project.id} number={number}/>)}
        </section>}
        {gallery('Chat images',attachments)}
        {!attachments.length && <p>Images and screenshots sent in project chats will appear here.</p>}
        <details className="asset-prompts">
            <summary>Project prompts · {prompts.length}</summary>
            <input type="search" aria-label="Search prompts" placeholder="Search all chats" value={query} onChange={event=>setQuery(event.target.value)}/>
            {prompts.map(turn=><button type="button" className="asset-row" key={turn.prompt} onClick={()=>onPrompt(turn)}>
                <span>{turn.prompt}</span><b>Reuse</b>
            </button>)}
        </details>
        {selected && <Lightbox asset={selected} onUse={onUse} onClose={()=>select(undefined)}/>}
    </div>
}
