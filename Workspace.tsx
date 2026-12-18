import { useEffect, useRef, useState } from 'react'
import { Editor } from './Editor'
import { Preview } from './Preview'
import { History } from './History'
import { Cover } from './Cover'
import { revise, type Project } from './model'
import { applyPrompt } from './prompt'
import './workspace.css'

export function Composer({compact=false,onSend}:{compact?:boolean,onSend:(text:string)=>boolean}) {
    const [text,setText] = useState('')
    return <form className={compact ? 'composer compact' : 'composer'} onSubmit={event => {
        event.preventDefault()
        if (text.trim() && onSend(text.trim())) setText('')
    }}>
        {!compact && <h2><label htmlFor="idea">What do you want to build?</label></h2>}
        <div className="prompt" onClick={event => {
            if (event.target === event.currentTarget) event.currentTarget.querySelector('textarea')?.focus()
        }}>
            <textarea id="idea" aria-label={compact ? 'Message Studio' : undefined} value={text}
                rows={2} maxLength={2000} onChange={event => setText(event.target.value)}
                placeholder={compact ? 'Describe a change…' : 'Describe your game… Try “Collect stars in a forest on easy mode.”'}
                onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                    }
                }}/>
            <button disabled={!text.trim()} aria-label={compact ? 'Send' : 'Create game'}>
                {!compact && 'Create game '}<span aria-hidden="true">↑</span>
            </button>
        </div>
    </form>
}

type Props = {
    project:Project
    initialEdit:boolean
    onDuplicate:()=>void
    onBack:()=>void
    onChange:(next:Project)=>boolean
}

const icons = {
    Chat:'M21 13a5 5 0 0 1-5 5H9l-6 4V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5z M8 9h8 M8 13h5',
    Settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
    History:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l4 2',
    Duplicate:'M8 8h13v13H8z M15 5V3H3v12h2',
}
type Tab = 'Chat'|'Settings'|'History'

function Icon({name}:{name:keyof typeof icons}) {
    return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[name]}/>
    </svg>
}

export function Workspace({project:p,initialEdit,onBack,onChange,onDuplicate}:Props) {
    const [tab,setTab] = useState<Tab>(initialEdit ? 'Settings' : 'Chat')
    const chat = p.chat ?? []
    const log = useRef<HTMLDivElement>(null)
    useEffect(() => {
        if (log.current) log.current.scrollTop = log.current.scrollHeight
    },[chat.length,tab])
    useEffect(() => {
        document.title = p.title + ' · Hoprift Studio'
        return () => { document.title = 'Studio · Hoprift' }
    },[p.title])
    function send(prompt:string) {
        const {config,turn} = applyPrompt(prompt,p)
        const next = revise(p,config,prompt)
        return onChange({...next,chat:[...chat,turn]})
    }
    const suggestions = [
        p.mode === 'collect' ? 'Dodge spikes' : 'Collect stars',
        p.difficulty === 'Hard' ? 'Make it easier' : 'Make it harder',
        'Try ' + ({Ocean:'Sunset',Sunset:'Forest',Forest:'Ocean'})[p.theme],
    ]
    return <section className="session">
        <div className="project-bar">
            <button className="back" onClick={onBack}>← My games</button>
            <div className="project-art" aria-hidden="true"><Cover {...p}/></div>
            <h1>{p.title}</h1>
            <small>Saved in this browser</small>
            <button className="copy-game" onClick={onDuplicate} title="Create a copy with a fresh chat and playtest history">
                <Icon name="Duplicate"/> Duplicate
            </button>
        </div>
        <div className="workspace">
            <div className="panel">
                <div className="tabs" role="group" aria-label="Project tools">
                    {(['Chat','Settings','History'] as const).map(name =>
                        <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
                            <Icon name={name}/>{name}
                        </button>)}
                </div>
                {tab === 'Settings' && <Editor key={p.updated} initial={p} onCancel={() => setTab('Chat')}
                    onSave={config => onChange(revise(p,config,'Edited settings'))}/>}
                {tab === 'History' && <History project={p} onChange={onChange}/>}
                <div className="conversation" hidden={tab !== 'Chat'}>
                    <div className="log" role="log" aria-label="Project chat" ref={log}>
                        {!chat.length && <p>What would you like to change? Try “Rename it Star Quest” or choose a suggestion below.</p>}
                        {chat.map(({prompt,reply},i) => <div key={i}>
                            <p>{prompt}</p>
                            <div className="reply"><img src="/icon.svg" width="30" height="30" alt="Studio"/>
                                <div>{reply}</div>
                            </div>
                        </div>)}
                    </div>
                    <div className="suggestions">
                        {suggestions.map(text => <button key={text} onClick={() => send(text)}>{text}</button>)}
                    </div>
                    <Composer compact onSend={send}/>
                    <small>Local commands · Title, mode, theme &amp; difficulty</small>
                </div>
            </div>
            <Preview project={p} onChange={onChange}/>
        </div>
    </section>
}
