import {isIsland,isWorld} from './player/definition'
import { useEffect, useRef } from 'react'
import { Editor } from './Editor'
import { Preview } from './Preview'
import { History } from './History'
import { Composer } from './Composer'
import { revise, type Project } from './model'
import { applyPrompt } from './prompt'
import './workspace.css'

import type { Store } from './store'

type Props = {
    store:Store
    project:Project
    tab:Tab
    thread:string
    onChat:()=>void
    onDuplicate:()=>void
    onDelete:()=>void
    onChange:(next:Project,restore?:number,lighting?:{extra?:boolean,prompt:string})=>Promise<boolean>
}

const icons = {
    Chat:'M21 13a5 5 0 0 1-5 5H9l-6 4V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5z M8 9h8 M8 13h5',
    Settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
    History:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l4 2',
    Duplicate:'M8 8h13v13H8z M15 5V3H3v12h2',
}
export type Tab = 'Chat'|'Settings'|'History'|'Play'

export function Icon({name}:{name:keyof typeof icons}) {
    return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[name]}/>
    </svg>
}

export function Workspace({store,project:p,tab,thread,onChat,onChange,onDuplicate,onDelete}:Props) {
    const active = p.threads?.find(t=>t.id===thread)
    const chat = active?.turns ?? p.chat ?? []
    const log = useRef<HTMLDivElement>(null)
    useEffect(() => {
        if (log.current) log.current.scrollTop = log.current.scrollHeight
    },[chat.length,tab,thread])
    useEffect(() => {
        document.title = p.title + ' · Hoprift Studio'
        return () => { document.title = 'Studio · Hoprift' }
    },[p.title])
    function send(prompt:string,images?:string[],theme?:Project['theme']) {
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
        return onChange(active ? {...next,threads:p.threads?.map(t=>t===active ? {...t,turns} : t)} : {...next,chat:turns},undefined,lighting)
    }
    const suggestions = isIsland(p.definition)?[p.definition.extra?'Remove the pier lanterns':'Add four lanterns at the pier','90 seconds']:p.definition ? ['60 seconds','90 seconds'] : [
        p.mode === 'collect' ? 'Dodge spikes' : 'Collect stars',
        p.difficulty === 'Hard' ? 'Make it easier' : 'Make it harder',
        'Try ' + ({Ocean:'Sunset',Sunset:'Forest',Forest:'Ocean'})[p.theme],
    ]
    return <section className="session">
        <div className="project-bar">
            <h1>{p.title}</h1>
            <small>{store.remote?'Hoprift account · v'+p.version :isIsland(p.definition)||isWorld(p.definition)?'Local Forma · World r'+p.definition.pin.world.revision:'Saved in this browser'}</small>
            {tab==='Play' && <button className="copy-game" onClick={onChat}>{isWorld(p.definition)||isIsland(p.definition)?'Chat':'Edit'}</button>}
        </div>
        <div className="workspace" data-view={tab}>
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
                        {!chat.length && <p>{isWorld(p.definition)?'Describe a change to this world.':p.definition ? 'Drive through all three gates in order. Choose a duration or rename your game.' : 'What would you like to change? Try “Rename it Star Quest” or choose a suggestion below.'}</p>}
                        {chat.map(({prompt,reply,images},i) => <div key={i}>
                            <p>{images?.map((src,j)=><img key={j} className="reference" src={src} alt="Color reference"/>)}{prompt}</p>
                            <div className="reply"><img src="/icon.svg" width="30" height="30" alt="Studio"/>
                                <div>{reply}</div>
                            </div>
                        </div>)}
                    </div>
                    {!isWorld(p.definition)&&!isIsland(p.definition)&&<div className="suggestions">
                        {suggestions.map(text => <button key={text} onClick={() => send(text)}>{text}</button>)}
                    </div>}
                    <Composer key={thread} compact onSend={send}/>
                    <small>{isWorld(p.definition)?'Local commands · Terrain, props and goals':isIsland(p.definition)?'Local commands · Pier lanterns, title & duration':p.definition?'Local commands · Title & duration':'Local commands · Title, mode, theme & difficulty'}</small>
                </div>
            </div>}
            <Preview account={store.remote?store.code:undefined} project={p} onChange={onChange}/>
        </div>
    </section>
}
