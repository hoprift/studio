import { useEffect, useRef, useState } from 'react'
import type { Project } from '../lib/model'
import type { Activity } from '../lib/studioData'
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

type ActivityProps = {activity:Activity,onRetry?:()=>void,onStop?:()=>void,onFix?:(message:string)=>void}

function Elapsed({started,ended}:Activity) {
    const [now,setNow]=useState(Date.now)
    useEffect(()=>{
        if(ended!==undefined) return
        const timer=window.setInterval(()=>setNow(Date.now()),1000)
        return ()=>window.clearInterval(timer)
    },[ended])
    const ms=Math.max(0,(ended??now)-started)
    return <span aria-live="off">{ms<1000 ? '<1s' : Math.floor(ms/1000)+'s'}</span>
}

export function BuildActivity({activity,onRetry,onStop,onFix}:ActivityProps) {
    const {steps,ended,error,cancelled,tokens}=activity
    const running=ended===undefined && !error && !cancelled
    const status=cancelled?'Stopped':error?'Failed':running?'In progress':'Complete'
    return <section className="build-activity" aria-label="Build activity">
        <div className="build-bar">
            <strong role="status">Activity · <span>{status}</span></strong>
            <span className="build-stats">
                <Elapsed {...activity}/> · {tokens===undefined ? 'Usage unavailable' : tokens.toLocaleString()+' token'+(tokens===1?'':'s')}
            </span>
            {running && onStop && <button onClick={onStop}>Stop generation</button>}
        </div>
        <ol>
            {steps.map((text,i)=>{
                const current=i===steps.length-1
                const mark=current && cancelled?'–':current && error?'!':current && running?'…':'✓'
                return <li key={i} data-mark={mark}>
                    <span aria-hidden="true">{mark}</span>{text}
                </li>
            })}
        </ol>
        {error && !cancelled && <p role="alert">{error}</p>}
        {(error || cancelled) && <div className="build-bar">
            {onRetry && <button onClick={onRetry}>Retry</button>}
            {error && !cancelled && onFix && <button onClick={()=>onFix(error)}>Fix with AI</button>}
        </div>}
    </section>
}

export function BuildFeed({project,render,activity,onRetry,onStop,onFix}:Partial<ActivityProps> & {project:Project,render?:string}) {
    const [selected,select]=useState<number>()
    const [expired,setExpired]=useState(false)
    useEffect(()=>{
        setExpired(false)
        if(render) return
        const timer=setTimeout(()=>setExpired(true),15000)
        return ()=>clearTimeout(timer)
    },[render])
    const assets:Asset[]=[{name:'Cover art'}]
    if(render) assets.push({name:'Game render',src:render})
    return <section className="build-feed" aria-label="Current project preview">
        {activity && <BuildActivity activity={activity} onRetry={onRetry} onStop={onStop} onFix={onFix}/>}
        <div className="build-bar">
            {!render && !expired ? <Working text="Waiting for preview…"/> :
                <strong>{render?'Current build':'Cover ready'}</strong>}
        </div>
        <div className="build-assets">
            {assets.map((asset,i)=><button key={asset.name} aria-label={'Enlarge '+asset.name} onClick={()=>select(i)}>
                <div className="build-art"><Artwork asset={asset} project={project}/></div>
                <span>{asset.name} <b aria-hidden="true">↗</b></span>
            </button>)}
            {!render && !expired && <div className="build-placeholder" aria-hidden="true"/>}
        </div>
        {!render && expired && <p>Game render unavailable. Try restarting the preview.</p>}
        {selected!==undefined && assets[selected] && <Gallery key={assets.length} assets={assets} project={project} initial={selected} close={()=>select(undefined)}/>}
    </section>
}
