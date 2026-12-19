import {isIsland,isWorld} from '../../player/definition'
import { useEffect, useRef, useState } from 'react'
import { Editor } from './Editor'
import { Preview } from './Preview'
import { History } from './History'
import { Composer } from './Composer'
import { revise, type Project } from '../lib/model'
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
    onDuplicate:()=>void
    onDelete:()=>void
    onChange:(next:Project,restore?:number,lighting?:{extra?:boolean,prompt:string})=>Promise<boolean>
}

const icons = {
    Settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
    History:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l4 2',
}
export type Tab = 'Chat'|'Settings'|'History'|'Play'

export function Icon({name}:{name:keyof typeof icons}) {
    return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[name]}/>
    </svg>
}

export function Workspace({store,project:p,tab,thread,onChat,onCreated,onChange,onDuplicate,onDelete}:Props) {
    const active = p.threads?.find(t=>t.id===thread)
    const chat = thread==='new' ? [] : active?.turns ?? p.chat ?? []
    const log = useRef<HTMLDivElement>(null)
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
        if (log.current) log.current.scrollTop = log.current.scrollHeight
    },[chat.length,tab,thread])
    useEffect(() => {
        document.title = p.title + ' · Hoprift Studio'
        return () => { document.title = 'Studio · Hoprift' }
    },[p.title])
    async function send(prompt:string,images?:string[],theme?:Project['theme']) {
        const {config,turn} = applyPrompt(prompt,p,theme)
        const island=isIsland(p.definition)
        let lighting:{extra?:boolean,prompt:string}|undefined
        if (p.definition) {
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
        const next = revise(p,config,prompt)
        const turns = [...chat,{...turn,images}]
        if(thread==='new') {
            const fresh={id:crypto.randomUUID(),name:'New conversation',turns}
            const saved=await onChange({...next,threads:[fresh,...p.threads ?? []]},undefined,lighting)
            if(saved) onCreated(fresh.id)
            return saved
        }
        return onChange(active ? {...next,threads:p.threads?.map(t=>t===active ? {...t,turns} : t)} : {...next,chat:turns},undefined,lighting)
    }
    const suggestions = p.definition ? [] : [
        p.mode === 'collect' ? 'Dodge spikes' : 'Collect stars',
        p.difficulty === 'Hard' ? 'Make it easier' : 'Make it harder',
        'Try ' + ({Ocean:'Sunset',Sunset:'Forest',Forest:'Ocean'})[p.theme],
    ]
    return <section className="session" data-version={p.version}>
        <div className="workspace" data-view={tab} ref={workspace} style={{'--panel-width':width+'px'} as React.CSSProperties}>
            {tab!=='Play' && <div className="panel">
                <h2>{tab}</h2>
                {tab === 'Settings' && <>
                    {!isWorld(p.definition)&&!isIsland(p.definition)&&<Editor key={p.updated} initial={p} onCancel={onChat}
                        onSave={config => onChange(revise(p,config,'Edited settings'))}/>}
                    <div className="tools">
                        <button onClick={onDuplicate}>Duplicate</button>
                        <button onClick={onDelete}>Delete project</button>
                    </div>
                </>}
                {tab === 'History' && <History store={store} project={p} onChange={onChange}/>}
                <div className="conversation" hidden={tab !== 'Chat'}>
                    <div className="log" role="log" aria-label="Project chat" ref={log}>
                        {!chat.length && <p>{isWorld(p.definition)?'Describe a change to this world.':p.definition ? 'Drive through all three gates in order. Type a new duration or rename your game.' : 'What would you like to change? Try “Rename it Star Quest” or choose a suggestion below.'}</p>}
                        {chat.map(({prompt,reply,images},i) => <div key={i}>
                            <p>{images?.map((src,j)=><img key={j} className="reference" src={src} alt="Color reference"/>)}{prompt}</p>
                            <div className="reply"><img src="/icon.svg" width="30" height="30" alt="Studio"/>
                                <div>{reply}</div>
                            </div>
                        </div>)}
                    </div>
                    {suggestions.length>0 && <div className="suggestions">
                        {suggestions.map(text => <button key={text} onClick={() => send(text)}>{text}</button>)}
                    </div>}
                    <Composer key={thread} compact onSend={send}/>
                </div>
            </div>}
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
            <Preview account={store.remote?store.code:undefined} project={p} onChange={onChange}/>
        </div>
    </section>
}
