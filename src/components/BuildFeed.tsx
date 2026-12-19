import { useEffect, useRef, useState } from 'react'
import type { Project } from '../lib/model'
import { Cover, Hop } from './Cover'
import './build-feed.css'

export function Working({text,stage=0}:{text:string,stage?:number}) {
    return <div className="working" data-stage={stage} role="status">
        <svg viewBox="164 20 300 290" width="46" height="46" aria-hidden="true">
            <g className="rider"><Hop/></g>
            <path fill="#ffdc39" d="M414 36l8 24 24 8-24 8-8 24-8-24-24-8 24-8Z"/>
        </svg>
        <strong>{text}</strong>
    </div>
}

type Asset = {name:string,src?:string}

function Artwork({asset,project}:{asset:Asset,project:Project}) {
    return asset.src ? <img src={asset.src} alt={asset.name}/> : <Cover {...project}/>
}

function Gallery({assets,project,initial,close}:{
    assets:Asset[],project:Project,initial:number,close:()=>void
}) {
    const dialog=useRef<HTMLDialogElement>(null)
    const [index,select]=useState(initial)
    const asset=assets[index]
    useEffect(()=>{ dialog.current?.showModal() },[])
    return <dialog className="build-gallery" aria-label="Project artwork" ref={dialog} onClose={close}
        onClick={e=>{if(e.target===dialog.current) dialog.current.close()}}
        onKeyDown={e=>{
            if(e.key==='ArrowRight') select((index+1)%assets.length)
            if(e.key==='ArrowLeft') select((index+assets.length-1)%assets.length)
        }}>
        <section>
            <div className="build-bar">
                <strong>{project.title}</strong>
                <button aria-label="Close gallery" onClick={()=>dialog.current?.close()}>✕</button>
            </div>
            <div className="build-art"><Artwork asset={asset} project={project}/></div>
            <div className="build-bar">
                {assets.map(({name},i)=><button key={name} aria-pressed={i===index} onClick={()=>select(i)}>{name}</button>)}
                {asset.src && <a download={project.title+'.jpg'} href={asset.src}>Save JPG ↓</a>}
            </div>
        </section>
    </dialog>
}

export function BuildFeed({project,render}:{project:Project,render?:string}) {
    const [stage,setStage]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches ? 2 : 0)
    const [selected,select]=useState<number>()
    const [expired,setExpired]=useState(false)
    useEffect(()=>{
        if(stage===2) return
        const timer=setTimeout(()=>setStage(stage+1),1250)
        return ()=>clearTimeout(timer)
    },[stage])
    useEffect(()=>{
        if(render) return
        const timer=setTimeout(()=>setExpired(true),15000)
        return ()=>clearTimeout(timer)
    },[render])
    const assets:Asset[]=[]
    if(stage>=1) assets.push({name:'Cover art'})
    if(stage===2 && render) assets.push({name:'Game render',src:render})
    const waiting=stage===2 && !render && !expired
    const working=stage<2 || waiting
    return <section className="build-feed" aria-label="Current project preview">
        <div className="build-bar">
            {working ? <Working stage={stage} text={['Preparing cover art…','Framing the scene…','Waiting for preview…'][stage]}/> :
                <strong><span className="build-tick">✓</span> {render?'Current build':'Cover ready'}</strong>}
            {!waiting && <button onClick={()=>setStage(working?2:0)}>{working?'Skip':'↻ Replay'}</button>}
        </div>
        <div className="build-assets">
            {assets.map((asset,i)=><button key={asset.name} aria-label={'Enlarge '+asset.name} onClick={()=>select(i)}>
                <div className="build-art"><Artwork asset={asset} project={project}/></div>
                <span>{asset.name} <b aria-hidden="true">↗</b></span>
            </button>)}
            {working && <div className="build-placeholder" aria-hidden="true"/>}
        </div>
        {!render && expired && <p>Game render unavailable. Try restarting the preview.</p>}
        {selected!==undefined && <Gallery assets={assets} project={project} initial={selected} close={()=>select(undefined)}/>}
    </section>
}
