import {revise,versionsOf} from './model'
import {isIsland,isWorld} from './player/definition'
import {worldPrompt,islandPrompt,makeWorld,makeIsland} from './island'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { platform, watchProfile } from './session'
import { type Profile, type GameConfig, type Project } from './model'
import './style.css'
import { Cover } from './Cover'
import { Header } from './Header'
import { Composer } from './Composer'
import { Icon, Workspace, type Tab } from './Workspace'
import { applyPrompt } from './prompt'

import { Store } from './store'

const home = platform + '/'
function route() {
    const legacy = location.hash.match(/^#session\/([\w-]+)$/)?.[1]
    if (legacy) history.replaceState(null,'','/project/'+legacy)
    const value=location.pathname.match(/^\/project\/([^/]+)\/?$/)?.[1]
    let id=value
    try {if(value) id=decodeURIComponent(value)} catch { /* malformed link stays unavailable */ }
    return {id,
        tab:(history.state?.tab ?? 'Chat') as Tab, thread:String(history.state?.thread ?? '')}
}

function Studio({user}:{user:Profile}) {
    const [store]=useState(()=>new Store(user.code,user.studioApi===1))
    const [projects,setProjects] = useState<Project[] | null>(null)
    const live=useRef(true)
    const saving=useRef(false)
    const [busy,setBusy]=useState(false)
    const [error,setError] = useState('')
    const [{id,tab,thread},setRoute] = useState(route)
    const [expanded,setExpanded] = useState(false)
    useEffect(() => {
        function navigate() { setRoute(route()); setExpanded(false) }
        window.addEventListener('popstate',navigate)
        return () => window.removeEventListener('popstate',navigate)
    },[])
    const [query,setQuery] = useState('')
    function loaded(items:Project[]) {
        if (!live.current) return
        setProjects(items)
    }
    useEffect(()=>{
        live.current=true
        function sync(event?:StorageEvent) {
            if (event?.key && event.key!==store.key) return
            store.list().then(loaded,e=>setError(e.message))
        }
        sync()
        if (!store.remote) window.addEventListener('storage',sync)
        return ()=>{
            live.current=false
            window.removeEventListener('storage',sync)
        }
    },[store])
    useEffect(()=>{window.scrollTo(0,0)},[id,tab,thread])
    if (!projects) return error ? <p role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></p> : <p>Loading games…</p>
    async function write(task:()=>Promise<void>) {
        if (saving.current) {
            setError('Still saving. Please repeat your last change.')
            return false
        }
        saving.current=true
        setBusy(true)
        setError('')
        try {
            await task()
            return live.current
        } catch(e) {
            setError(e instanceof Error ? e.message : 'Changes could not be saved.')
            return false
        } finally {
            saving.current=false
            setBusy(false)
        }
    }
    function open(id?:string,tab:Tab='Chat',thread='') {
        if (!live.current) return
        history.pushState({tab,thread},'',id ? '/project/'+encodeURIComponent(id) : (import.meta.env.DEV && user.code==='offline' ? '/?local' : '/'))
        setRoute(route())
        setExpanded(false)
    }
    function create(config:GameConfig, chat:Project['chat'] = []) {
        const {title,theme,mode,difficulty,definition} = config
        const project = {title,theme,mode,difficulty,definition,chat,id:crypto.randomUUID(),updated:Date.now(),runs:0,best:0}
        return write(async()=>{
            const prompt=chat[0]?.prompt
            const island=(store.remote || (import.meta.env.DEV && user.code==='offline')) && !!prompt && islandPrompt(prompt)
            const world=!island && (store.remote || (import.meta.env.DEV && user.code==='offline')) && !!prompt && worldPrompt(prompt)
            if(world){
                if(!store.remote){
                    const def=await makeWorld(project.id,undefined,undefined,prompt)
                    project.definition=def
                    project.title=def.layout.name
                }
                chat[0].reply='Forma built the world. Try a playtest or describe a change.'
            }
            if(island){
                if(!store.remote) project.definition=await makeIsland(project.id)
                project.title='Marea · Lantern Run'
                project.theme='Ocean'
                chat[0].reply='Marea · Village, harbour, six lanterns and three gates. Try “Add four lanterns at the pier”.'
            }
            const created=await store.save('create',project,undefined,island?'marea':world?{prompt}:undefined)
            loaded([created,...projects!])
            setQuery('')
            open(created.id,world||island?'Chat':created.definition?'Play':'Chat')
        })
    }
    function duplicate(project:Project) {
        return write(async()=>{
            const copy=await store.save('duplicate',project)
            loaded([copy,...projects!])
            setQuery('')
            open(copy.id)
        })
    }
    const current = projects.find(p => p.id === id)
    const runs = projects.reduce((sum,p) => sum+p.runs,0)
    const visible = projects.filter(p => p.title.toLowerCase().includes(query.trim().toLowerCase()))
    const threads = current ? [{id:'',turns:current.chat ?? []},...current.threads ?? []] : []
    const selected = threads.find(t=>t.id===thread)?.id ?? ''
    function update(next:Project,restore?:number,lighting?:{extra?:boolean,prompt:string}) {
        return write(async()=>{
            if(!store.remote&&lighting&&isWorld(next.definition)){
                const base=Math.max(next.worldHead??0,...versionsOf(next).map(v=>v.config.definition?.pin.world.revision??0))
                const changed=await makeWorld(next.id,next.definition.layout,{base,revision:next.definition.pin.world.revision},lighting.prompt)
                next=revise(next,{...next,definition:{...changed,seconds:next.definition.seconds}},lighting.prompt)
                next.worldHead=changed.pin.world.revision
            }
            if(!store.remote && lighting && isIsland(next.definition)){
                const base=Math.max(...versionsOf(next).map(v=>v.config.definition?.pin.world.revision??0))
                const changed=await makeIsland(next.id,lighting.extra,{base,revision:next.definition.pin.world.revision})
                next=revise(next,{...next,definition:{...changed,seconds:next.definition.seconds}},lighting.prompt)
            }
            const saved=await store.save(restore && store.remote?'restore':'update',next,restore,lighting&&isWorld(next.definition)?{prompt:lighting.prompt}:lighting?.extra)
            loaded([saved,...projects!.filter(p=>p.id!==saved.id)])
        })
    }
    async function newChat() {
        if (!current) return
        const fresh = {id:crypto.randomUUID(),turns:[]}
        if (await update({...current,threads:[fresh,...current.threads ?? []]})) open(id,'Chat',fresh.id)
    }
    return <>
        <Header account={user} runs={runs}>
            {current && <div className="project-title">
                <i className="loot console" aria-hidden="true"/>
                <h1 title={current.title}>{current.title}</h1>
                {tab==='Play' && <button className="copy-game" onClick={()=>open(id,'Chat',selected)}>
                    {isWorld(current.definition)||isIsland(current.definition)?'Chat':'Edit'}
                </button>}
            </div>}
        </Header>
        <div className="studio" aria-busy={busy}>
            {expanded && <button className="scrim" aria-label="Close navigation" onClick={()=>setExpanded(false)}/>}
            <nav className="sidebar" data-expanded={expanded} aria-label="Studio">
                <button className="toggle" aria-expanded={expanded} aria-label="Toggle navigation" onClick={()=>setExpanded(!expanded)}>☰</button>
                {current ? <button aria-label="Back to projects" title="Back to projects" onClick={()=>open()}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
                    <span>Back to projects</span>
                </button> :
                    <button className="new" aria-label="Build a new game" onClick={()=>{open(); requestAnimationFrame(()=>document.getElementById('idea')?.focus())}}>＋ <span>New game</span></button>}
                <div className="lists">
                    {current ? <>
                        <h3>Chats</h3>
                        <button aria-label="New chat" onClick={newChat}>＋ <span>New chat</span></button>
                        {threads.map(t=>{
                            const name=t.turns[0]?.prompt || (t.id ? 'New conversation' : 'Main chat')
                            return <button key={t.id} title={name} aria-label={name} aria-current={tab==='Chat' && selected===t.id}
                                onClick={()=>open(id,'Chat',t.id)}><Icon name="Chat"/><span>{name}</span></button>
                        })}
                    </> : <>
                        <h3>Projects</h3>
                        {projects.map(p=><button key={p.id} title={p.title} aria-label={p.title} onClick={()=>open(p.id)}>
                            <i className="mini"><Cover {...p}/></i><span>{p.title}</span>
                        </button>)}
                    </>}
                </div>
                {current && <button aria-label="History" aria-current={tab==='History'} onClick={()=>open(current.id,'History',selected)}>
                    <Icon name="History"/><span>History</span>
                </button>}
                <button aria-label="Settings" aria-current={tab==='Settings'} onClick={()=>open(current?.id,'Settings',selected)}>
                    <Icon name="Settings"/><span>Settings</span>
                </button>
            </nav>
            <main>
            {error && <p role="alert">{error}</p>}
            {current ? <Workspace store={store} key={current.id} project={current} tab={tab} thread={selected}
                onChange={update} onChat={()=>open(id,'Chat',selected)}
                onDuplicate={()=>duplicate(current)}
                onDelete={()=>{
                    if (confirm('Delete “'+current.title+'” and all its chats and history?')) void write(async()=>{
                        await store.save('delete',current)
                        loaded(projects.filter(p=>p.id!==id))
                        open()
                    })
                }}/> :
            <section className="library">
                {id && <p role="alert">This project isn’t available in this browser.</p>}
                {tab==='Settings' ? <>
                    <h1>Studio settings</h1>
                    <p className="note">Signed in as {user.name} · {user.plan}</p>
                    <p><a className="back" href={home+'#profile'}>Manage profile ↗</a></p>
                    <p>Choose a project to edit its game settings, duplicate it or delete it.</p>
                    {projects.map(p=><button className="entry" key={p.id} onClick={()=>open(p.id,'Settings')}>{p.title} →</button>)}
                </> : <>
                <div className="intro">
                    <h1>Build a new game</h1>
                    <Composer onSend={(prompt,images,theme) => {
                        const {config,turn} = applyPrompt(prompt,undefined,theme)
                        return create(config,[{...turn,images}])
                    }}/>
                </div>
                <div className="row">
                    <h2>Projects ({projects.length})</h2>
                    <input type="search" placeholder="Search games" aria-label="Search games" value={query} onChange={e => setQuery(e.target.value)}/>
                </div>
                {!projects.length && <div className="empty"><i className="loot console"/>Your games will appear here.</div>}
                <div className="cards">
                    {visible.map(p => <article className="tile" key={p.id}>
                        <div>
                            <div className="art"><Cover {...p}/></div>
                            <div className="details"><h3>{p.title}</h3><span>{p.definition?'Kern course':p.mode} · {p.runs} {p.runs === 1 ? "playtest" : "playtests"}</span></div>
                        </div>
                        <div className="tools">
                            <button onClick={() => open(p.id,"Play")}>▶ Play</button>
                            <button onClick={() => open(p.id)}>Edit</button>

                        </div>
                    </article>)}
                </div>
                {!!projects.length && !visible.length && <p>No matching games. <button className="back" onClick={() => setQuery('')}>Clear search</button></p>}
                <p className="note">{store.remote?'Projects are saved to your Hoprift account.':'Local projects and chats stay in this browser. Forma islands also use local server storage.'}</p>
                </>}
            </section>}
            </main>
        </div>
    </>
}

function App() {
    const [user,setUser] = useState<Profile | null | 'loading' | 'error'>('loading')
    useEffect(() => {
        if (import.meta.env.DEV && sessionStorage.getItem('studio.offline')==='1') {
            setUser({code:'offline',name:'Local preview',credits:0,plan:'Local'})
            return
        }
        return watchProfile(setUser)
    },[])
    const account = typeof user === 'object' && user
    if (account) return <Studio key={JSON.stringify([account.code,account.studioApi])} user={account}/>
    return <>
        <Header/>
        <main className="shell">{user === 'loading' ? <p>Opening Studio…</p> : user === 'error' ?
            <p>Couldn’t load your account. <button className="back" onClick={() => location.reload()}>Retry</button></p> :
            <><h1>Your game studio</h1><p>Sign in to create and play your own games.</p><a className="action primary" href={home+'#profile'}>Sign in on Hoprift ↗</a></>}
        </main>
    </>
}
if (import.meta.env.DEV && location.pathname==='/') {
    if (location.search==='?local') sessionStorage.setItem('studio.offline','1')
    else sessionStorage.removeItem('studio.offline')
}
if (import.meta.env.PROD && location.hostname.endsWith('.vercel.app')) {
    location.replace('https://studio.hoprift.ahsmus.com'+location.pathname+location.search+location.hash)
} else {
    createRoot(document.getElementById('root')!).render(<App/>)
}
