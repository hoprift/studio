import { useEffect, useMemo, useRef, useState } from 'react'
import { isWorld, packaged } from '../../player/definition'
import { islandFiles } from '../lib/island'
import { versionsOf, type Project, type Version } from '../lib/model'
import { request } from '../lib/session'
import type { Store } from '../lib/store'
import { getRender } from '../lib/studioData'
import { Cover } from './Cover'
import {Dropdown} from '@hoprift/components/studio'
import './assets.css'

type Props = {
    project: Project
    store: Store
    render?: string
    onUse: (src:string)=>void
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

const categories=['All assets','Animations','Props','Images']
type WorldAsset = {name:string, detail:string, download?:string, data?:string, animated?:boolean}

function hasAnimations(data:string) {
    // Read only the JSON chunk of a binary glTF file.
    try {
        const header=atob(data.slice(0,28))
        if(!header.startsWith('glTF')) return false
        const size=new DataView(Uint8Array.from(header,c=>c.charCodeAt(0)).buffer).getUint32(12,true)
        const json=atob(data.slice(0,Math.ceil((20+size)/3)*4)).slice(20,20+size)
        return !!JSON.parse(json).animations?.length
    } catch { return false }
}

export function Assets({project,store,render,onUse}:Props) {
    const [category,setCategory]=useState(categories[0])
    const [files,setFiles]=useState<WorldAsset[]>([])
    const [loading,setLoading]=useState(false)
    const [fileError,setFileError]=useState(false)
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

    const worlds=useMemo(()=>{
        const unique=new Map<string,Version>()
        for(const version of versions) {
            const def=version.config.definition
            if(def && packaged(def) && !unique.has(def.pin.manifestHash)) unique.set(def.pin.manifestHash,version)
        }
        return [...unique.values()]
    },[versions])
    useEffect(()=>{
        let live=true
        setFiles([])
        setFileError(false)
        setLoading(!!worlds.length)
        async function load(){
            // Load one revision at a time to avoid parallel downloads of large packs.
            const seen=new Set<string>()
            for(const {config,number} of worlds){
                const def=config.definition!
                const name=isWorld(def)?def.layout.name:'Marea'
                try {
                    const pack=store.remote
                        ? (await request(store.code,'island',{id:project.id,hash:def.pin.manifestHash})).files
                        : await islandFiles(project.id,def)
                    if(!live) return
                    if(!pack) throw Error()
                    const assets:WorldAsset[]=[]
                    for(const [path,data] of Object.entries(pack)){
                        if(!path.endsWith('.glb') || seen.has(data)) continue
                        seen.add(data)
                        assets.push({name:path,detail:name+' · v'+number,data,animated:hasAnimations(data),
                            download:name+'-v'+number+'-'+path.replaceAll('/','-')})
                    }
                    setFiles(previous=>[...previous,...assets])
                } catch {
                    if(!live) return
                    setFileError(true)
                }
            }
            if(live) setLoading(false)
        }
        void load()
        return ()=>{live=false}
    },[worlds,store,project.id,attempt])

    const seen = new Set<string>()
    function unique({src}:ImageAsset) {
        if(!/^data:image\/(png|jpeg|webp);base64,/.test(src) || seen.has(src)) return false
        seen.add(src)
        return true
    }
    const artwork:ImageAsset[]=[]
    if(cover) artwork.push({name:'Cover art',src:cover,detail:project.title})
    if(render) artwork.push({name:'Current preview',src:render,detail:project.title})
    const turns = [...project.chat??[],...project.threads?.flatMap(thread=>thread.turns)??[]]
    const attachments=turns.flatMap(turn=>turn.images?.map(src=>({src,detail:turn.prompt,name:'Reference image'}))??[])
    const term=query.trim().toLowerCase()
    const matches=({name,detail}:{name:string,detail:string})=>(name+' '+detail).toLowerCase().includes(term)
    const images=category==='Props'||category==='Animations'?[]:[...artwork,...renders,...attachments].filter(unique).filter(matches)
    const props:WorldAsset[]=[]
    for(const {config,number} of worlds){
        if(!isWorld(config.definition)) continue
        const counts=new Map<string,number>()
        for(const item of config.definition.layout.items){
            const name=item.asset?.name??item.kind
            counts.set(name,(counts.get(name)??0)+1)
        }
        for(const [name,count] of counts) props.push({name,detail:config.definition.layout.name+' · v'+number+' · ×'+count})
    }
    const models=[...props,...files].filter(item=>matches(item) &&
        (category==='All assets'||category==='Props'||(category==='Animations'&&item.animated)))
    const showFiles=category!=='Images'
    return <div className="project-assets">
        <div ref={svg} hidden><Cover {...project}/></div>
        <div className="asset-tools">
            <input type="search" aria-label="Search assets" placeholder="Search assets" value={query} onChange={event=>setQuery(event.target.value)}/>
            <Dropdown label="Filter assets" value={category} options={categories.map(label=>({label,value:label}))} onChange={setCategory}/>
        </div>
        <div className="asset-results">
            <div className="asset-grid">
                {images.map((item,index)=><button key={index} onClick={()=>select(item)} title={item.detail}>
                    <img loading="lazy" src={item.src} alt=""/>
                    <span>{item.name==='Reference image'?item.detail:item.name}</span>
                </button>)}
                {models.map(({name,detail,data,download,animated},index)=>{
                    const label=<><span>{name}</span><small>{detail}{animated?' · Animated':''}</small></>
                    return data?<a key={index} title={download} href={'data:model/gltf-binary;base64,'+data} download={download}>
                        {label}<b>Download ↓</b>
                    </a>:<div key={index}>{label}</div>
                })}
            </div>
            {failed && <button onClick={()=>retry(i=>i+1)}>Couldn’t load previous versions. Retry</button>}
            {showFiles && fileError && <button onClick={()=>retry(i=>i+1)}>Couldn’t load 3D files. Retry</button>}
            {showFiles && loading && <p role="status">Loading 3D files…</p>}
            {!images.length && !models.length && !(showFiles && (loading||fileError)) && !failed && <p role="status">No matching assets.</p>}
        </div>
        {selected && <Lightbox asset={selected} onUse={onUse} onClose={()=>select(undefined)}/>}
    </div>
}
