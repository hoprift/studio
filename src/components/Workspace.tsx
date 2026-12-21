import {isIsland,isWorld} from '../../player/definition'
import { useEffect, useRef, useState } from 'react'
import { BuildFeed } from './BuildFeed'
import { Assets } from './Assets'
import { ProjectContext } from './ProjectContext'
import { saveRender, answer, contextFor, type Activity, type Generation } from '../lib/studioData'
import { remixLink } from '../lib/remix'
import { Editor } from './Editor'
import { Preview } from './Preview'
import { History } from './History'
import { Composer, type ComposerDraft, type ComposerOptions } from './Composer'
import { revise, versionsOf, type Project, type Version } from '../lib/model'
import { applyPrompt } from '../lib/prompt'
import './workspace.css'

import type { Store } from '../lib/store'

type Props = {
    store:Store
    project:Project
    tab:Tab
    thread:string
    onCreated:(id:string)=>void
    onChat:()=>void
    onDelete:()=>void
    onChange:(next:Project,restore?:number,lighting?:{extra?:boolean,prompt:string},generation?:Generation)=>Promise<boolean>
    onDuplicate:(version:Version)=>Promise<boolean>
    onStop?:()=>void
    generating:boolean
    activity?:Activity
}

export type Tab = 'Chat'|'Settings'|'History'|'Play'|'Assets'|'Context'
type Attempt = Generation & {thread:string, images?:string[], theme?:Project['theme']}

export function Workspace({store,project:p,tab,thread,onChat,onCreated,onChange,onDelete,onDuplicate,onStop,generating,activity}:Props) {
    const active = p.threads?.find(t=>t.id===thread)
    const chat = thread==='new' ? [] : active?.turns ?? p.chat ?? []
    const log = useRef<HTMLDivElement>(null)
    const renderKey = p.codexSource ? 'codex-'+(p.version??p.updated) : p.definition ? JSON.stringify([p.definition.pin.manifestHash,p.definition.seconds])
        : JSON.stringify([p.theme,p.mode,p.difficulty,p.title])
    const [frame,setFrame]=useState<{key:string,url:string}>()
    const render=frame?.key===renderKey?frame.url:undefined
    const version=p.version ?? versionsOf(p)[0].number
    useEffect(()=>{
        if(render) void saveRender(store,p,render,version)
    },[store,render,version])
    const [attempt,setAttempt]=useState<Attempt>()
    const [draft,setDraft]=useState<ComposerDraft>()
    useEffect(()=>{ if (draft && tab==='Chat') setDraft(undefined) },[draft,tab])
    function compose(value:ComposerDraft) {
        setDraft(value)
        if(tab!=='Chat') onChat()
    }
    const inThread=attempt?.thread===thread
    const pending=generating && inThread
    const status=!attempt || inThread ? activity : undefined
    const follow=useRef(true)
    const [behind,setBehind]=useState(false)
    function latest() {
        follow.current=true
        setBehind(false)
        if(log.current) log.current.scrollTop=log.current.scrollHeight
    }
    const workspace = useRef<HTMLDivElement>(null)
    const drag = useRef<{x:number,width:number} | null>(null)
    const [available,setAvailable] = useState(0)
    const [preferred,setPreferred] = useState<number>()
    const minimum = 330
    const maximum = Math.max(minimum,available - 380)
    const clamp = (width:number) => Math.min(maximum,Math.max(minimum,width))
    const width = clamp(preferred ?? Math.max(365,Math.round(available/3)))
    useEffect(()=>{
        const observer = new ResizeObserver(([entry])=>setAvailable(Math.floor(entry.contentRect.width)))
        observer.observe(workspace.current!)
        return ()=>observer.disconnect()
    },[])
    useEffect(() => {
        latest()
        const feed=log.current?.querySelector('.build-feed')
        if(!feed) return
        const observer=new ResizeObserver(()=>{
            if(follow.current) latest()
            else setBehind(true)
        })
        observer.observe(feed)
        return ()=>observer.disconnect()
    },[chat.length,tab,thread,pending,renderKey,status?.ended])
    useEffect(() => {
        document.title = p.title + ' · Hoprift Studio'
        return () => { document.title = 'Studio · Hoprift' }
    },[p.title])
    async function send(prompt:string,images?:string[],theme?:Project['theme'],options?:ComposerOptions) {
        if(generating) return false
        const generation:Generation = {prompt,mode:options?.mode ?? 'build',model:options?.model}
        const request={...generation,images,theme,thread}
        setAttempt(request)
        const context=contextFor(store,p)
        const {config,turn} = applyPrompt(prompt,p,theme,context)
        const island=isIsland(p.definition)
        let lighting:{extra?:boolean,prompt:string}|undefined
        const ai=generation.model==='codex'
        if(p.codexSource&&!ai){
            setDraft({text:prompt,images,mode:generation.mode})
            return false
        }
        if(ai){
            turn.reply=''
        } else if (generation.mode==='ask') {
            turn.reply=answer(prompt,p,context)
        } else if (p.definition) {
            const seconds=Number(prompt.match(/\b(60|90)\b/)?.[1] ?? p.definition.seconds)
            Object.assign(config,{mode:p.mode,theme:p.theme,difficulty:p.difficulty,definition:{...p.definition,seconds}})
            turn.reply=config.title+(island?' · Marea · ':isWorld(p.definition)?' · World · ':' · Switchback · ')+seconds+'s. Change the title or choose 60 or 90 seconds.'
            if(isWorld(p.definition)&&config.title===p.title&&seconds===p.definition.seconds){
                lighting={prompt}
                turn.reply='Forma saved the updated world. You can play this version now.'
            }
            if(isIsland(p.definition) && /laterne|lantern|lights?|lampen/i.test(prompt)){
                const extra=!/entfern|weniger|remove|delete|fewer/i.test(prompt)
                if(extra!==p.definition.extra)lighting={extra,prompt}
                turn.reply=(lighting?'Harbour updated':'No change')+' · '+(extra?'Four extra lanterns on the pier.':'Original six lanterns.')
            }
        }
        const next = ai||generation.mode==='ask' ? p : revise(p,config,prompt)
        const entry={...turn,...generation,images,theme,tokens:ai?undefined:0}
        if(ai)generation.edit={turn:entry,history:chat}
        const turns = [...chat,entry]
        if(thread==='new') {
            const fresh={id:crypto.randomUUID(),name:'New conversation',turns}
            const saved=await onChange({...next,threads:[fresh,...p.threads ?? []]},undefined,lighting,generation)
            if(saved) {
                setAttempt({...request,thread:fresh.id})
                onCreated(fresh.id)
            }
            return saved
        }
        return onChange(active ? {...next,threads:p.threads?.map(t=>t===active ? {...t,turns} : t)} : {...next,chat:turns},undefined,lighting,generation)
    }
    const suggestions = p.codexSource ? [] : p.definition ? [
        ...(isIsland(p.definition)?[p.definition.extra?'Remove lanterns':'Add four lanterns at the pier']:[]),
        ...(isWorld(p.definition)?['Two gates are enough to win']:[]),
    ] : [
        p.mode === 'collect' ? 'Dodge spikes' : 'Collect stars',
        p.difficulty === 'Hard' ? 'Make it easier' : 'Make it harder',
        'Try ' + ({Ocean:'Sunset',Sunset:'Forest',Forest:'Ocean'})[p.theme],
    ]
    return <section className="session" data-version={p.version}>
        <div className="workspace" data-view={tab} ref={workspace} style={{'--panel-width':width+'px'} as React.CSSProperties}>
            <div className="panel" hidden={tab==='Play'}>
                <h2>{tab}</h2>
                {tab === 'Settings' && <Editor link={remixLink(p)} key={p.updated} initial={p.title} onDelete={onDelete}
                    onSave={async title => {
                        if (await onChange(revise(p,{...p,title},'Renamed project'))) onChat()
                    }}/>}
                {tab === 'History' && <History store={store} project={p} onChange={onChange} onDuplicate={onDuplicate}/>}
                {tab === 'Assets' && <Assets store={store} project={p} render={render} onUse={asset=>compose({asset})}/>}
                {tab === 'Context' && <ProjectContext store={store} project={p}/>}
                <div className="conversation" hidden={tab !== 'Chat'}>
                    <div className="log" role="log" aria-label="Project chat" ref={log} onScroll={e=>{
                        const el=e.currentTarget
                        follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<24
                        setBehind(!follow.current)
                    }}>
                        {!chat.length && !pending && <p>{isWorld(p.definition)?'Describe a change to this world.':p.definition ? 'Drive through all three gates in order. Type a new duration or rename your game.' : 'What would you like to change? Try “Rename it Star Quest” or choose a suggestion below.'}</p>}
                        {chat.map(({prompt,reply,images,mode='build',model,tokens,theme},i) => <div key={i}>
                            <p>{images?.map((src,j)=><img key={j} className="reference" src={src} alt="Color reference"/>)}{prompt}</p>
                            <div className="reply"><img src="/icon.svg" width="30" height="30" alt="Studio"/>
                                <div><span>{reply}</span>
                                    <footer className="turn-actions">
                                        <span>{mode==='ask'?'Ask':'Build'} · {tokens!==undefined?tokens+' tokens':model==='codex'?'Codex':'Usage unavailable'}</span>
                                        <button disabled={generating} onClick={()=>setDraft({text:prompt,images:images ?? [],mode,model})}>Edit</button>
                                        <button disabled={generating} title="Run this prompt against the current version" onClick={()=>send(prompt,images,theme,{mode,model})}>Regenerate</button>
                                    </footer>
                                </div>
                            </div>
                        </div>)}
                        {attempt && inThread && (pending || status?.error || status?.cancelled) && <div><p>{attempt.prompt}</p></div>}
                        {(chat.length>0 || status) && <BuildFeed key={JSON.stringify([thread,chat.length,renderKey])} project={p}
                            activity={status} render={render} onFix={message=>compose({
                                text:('Fix this error: '+message+'\n'+(attempt?.prompt ?? '')).slice(0,2000),
                                mode:'build',images:attempt?.images
                            })}
                            onRetry={attempt && inThread ? ()=>send(attempt.prompt,attempt.images,attempt.theme,attempt) : undefined}/>}
                    </div>
                    {behind && <button className="build-latest" onClick={latest}>↓ Latest</button>}
                    {suggestions.length>0 && <div className="suggestions">
                        {suggestions.map(text => <button disabled={generating} key={text} onClick={() => send(text)}>{text}</button>)}
                    </div>}
                    {p.codexSource&&attempt&&!attempt.model&&<p role="alert">Select Codex in the model menu to continue this game.</p>}
                    <Composer key={thread} compact onSend={send} generating={generating} onStop={onStop} draft={draft}/>
                </div>
            </div>
            {tab!=='Play' && <div className="splitter" role="separator" aria-orientation="vertical"
                aria-label={tab+' width'} tabIndex={0} aria-valuemin={minimum} aria-valuemax={maximum}
                aria-valuenow={width} aria-valuetext={width+' pixels'}
                onPointerDown={e=>{
                    if (!e.isPrimary || e.button!==0) return
                    e.currentTarget.setPointerCapture(e.pointerId)
                    drag.current={x:e.clientX,width}
                }}
                onPointerMove={e=>{
                    if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
                        setPreferred(clamp(Math.round(drag.current.width+e.clientX-drag.current.x)))
                }}
                onLostPointerCapture={()=>{drag.current=null}}
                onDoubleClick={()=>setPreferred(undefined)}
                onKeyDown={e=>{
                    const next = {ArrowLeft:width-20,ArrowRight:width+20,Home:minimum,End:maximum,Enter:undefined}
                    if (!Object.hasOwn(next,e.key)) return
                    e.preventDefault()
                    const value = next[e.key as keyof typeof next]
                    setPreferred(value===undefined ? undefined : clamp(value))
                }}/>}
            <Preview onRender={url=>setFrame({key:renderKey,url})}
                onScreenshot={screenshot=>compose({screenshot})} onFix={text=>compose({text,mode:'build'})}
                account={store.remote?store.code:undefined} project={p} onChange={onChange}/>
        </div>
    </section>
}
