import { DashboardHero } from './components/DashboardHero'
import { GameIcon } from './components/GameIcon'
import { DeleteDialog } from './components/DeleteDialog'
import {isIsland,isWorld} from '../player/definition'
import {worldPrompt,islandPrompt,makeWorld,makeIsland} from './lib/island'
import { useEffect, useRef, useState } from 'react'
import { platform } from './lib/session'
import { revise, versionsOf, type Profile, type GameConfig, type Project } from './lib/model'
import { Cover } from './components/Cover'
import { Header } from './components/Header'
import { StudioSkeleton } from './components/StudioSkeleton'
import { Composer } from './components/Composer'
import { GearIcon } from './components/GearIcon'
import { Workspace, type Tab } from './components/Workspace'
import { applyPrompt } from './lib/prompt'
import { Store, copyTitle } from './lib/store'
import { ContextMenu, ChatIcon, chatName, type Popup } from './components/ContextMenu'
import type { ChatOptions, Thread } from './lib/model'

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

export function Studio({user}:{user:Profile}) {
    const [store]=useState(()=>new Store(user.code,user.studioApi===1))
    const [projects,setProjects] = useState<Project[] | null>(null)
    const live=useRef(true)
    const saving=useRef(false)
    const [busy,setBusy]=useState(false)
    const [error,setError] = useState('')
    const [{id,tab,thread},setRoute] = useState(route)
    const [expanded,setExpanded] = useState(false)
    const [popup,setPopup]=useState<Popup>()
    const [deletion,setDeletion]=useState<{kind:'project'|'chat',name:string,run:()=>void}>()
    useEffect(() => {
        function navigate() { setDeletion(undefined); setPopup(undefined); setRoute(route()); setExpanded(false) }
        window.addEventListener('popstate',navigate)
        return () => window.removeEventListener('popstate',navigate)
    },[])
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
    if (!projects) return error ? <p role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></p> : <StudioSkeleton/>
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
            open(created.id,world||island?'Chat':created.definition?'Play':'Chat')
        })
    }
    function duplicate(project:Project) {
        return write(async()=>{
            let copy=await store.save('duplicate',project)
            if(store.remote) {
                const title=copyTitle(project.title,projects!)
                if(copy.title!==title) {
                    // The account bridge duplicates by ID and cannot take a title.
                    loaded([copy,...projects!])
                    copy=await store.save('update',{...copy,title})
                }
            }
            loaded([copy,...projects!])
            open(copy.id)
        })
    }
    const current = projects.find(p => p.id === id)
    const runs = projects.reduce((sum,p) => sum+p.runs,0)
    const threads:Thread[] = current ? [
        ...(current.chat?.length ? [{...current.mainChat,id:'',turns:current.chat}] : []),
        ...(current.threads ?? []).filter(t=>t.turns.length)
    ].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)) : []
    const selected = thread==='new' ? thread : threads.find(t=>t.id===thread)?.id ?? threads[0]?.id ?? 'new'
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
    function newChat() {
        open(id,'Chat','new')
        requestAnimationFrame(()=>document.getElementById('idea')?.focus())
    }
    function deleteProject(project:Project) {
        setDeletion({kind:'project',name:project.title,run:()=>write(async()=>{
            await store.save('delete',project)
            loaded(projects!.filter(p=>p.id!==project.id))
            if (id===project.id) open()
        })})
    }
    function projectMenu(e:React.MouseEvent,project:Project) {
        e.preventDefault()
        setPopup({project,x:e.clientX,y:e.clientY})
    }
    function menu() {
        if(!popup) return null
        const common={popup,close:()=>setPopup(undefined)}
        if('project' in popup) {
            const p=popup.project
            return <ContextMenu {...common} actions={[
                {label:'Edit',run:()=>open(p.id)},
                {label:'Play',run:()=>open(p.id,'Play')},
                {label:'Duplicate',run:()=>duplicate(p)}
            ]} rename={title=>update(revise(p,{...p,title},'Renamed project'))}
                remove={()=>deleteProject(p)}/>
        }
        if(!current) return null
        const project=current
        const t=popup.chat
        function change(options:ChatOptions) {
            return update(t.id ? {...project,threads:project.threads?.map(item=>item.id===t.id?{...item,...options}:item)}
                : {...project,mainChat:{...project.mainChat,...options}})
        }
        return <ContextMenu {...common} actions={[
            {label:t.pinned?'Unpin chat':'Pin chat',run:()=>change({pinned:!t.pinned})}
        ]} rename={name=>change({name})} customize={change} remove={()=>setDeletion({kind:'chat',name:chatName(t),run:async()=>{
            const next=t.id ? {...project,threads:project.threads?.filter(item=>item.id!==t.id)}
                : {...project,chat:[],mainChat:undefined}
            if(await update(next) && selected===t.id && route().id===id && route().thread===thread)
                open(id,'Chat',threads.find(item=>item.id!==t.id)?.id ?? 'new')
        }})}/>
    }
    return <>
        {deletion && <DeleteDialog kind={deletion.kind} name={deletion.name} onCancel={()=>setDeletion(undefined)}
            onConfirm={()=>{setDeletion(undefined); deletion.run()}}/>}
        <Header account={user} runs={runs}>
            {current && <div className="project-title">
                <GameIcon {...current}/>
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
                            const name=chatName(t)
                            return <div key={t.id} className="chat-item" onContextMenu={e=>{
                                e.preventDefault()
                                setPopup({chat:t,x:e.clientX,y:e.clientY})
                            }}>
                                <button className="chat-icon" aria-label={'Customize icon for '+name} title="Icon & color" onClick={e=>{
                                    const rect=e.currentTarget.getBoundingClientRect()
                                    setPopup({chat:t,x:rect.right,y:rect.top,picker:true})
                                }}><ChatIcon {...t}/></button>
                                <button className="chat-link" title={name} aria-label={name} aria-current={tab==='Chat' && selected===t.id}
                                    onClick={()=>open(id,'Chat',t.id)}><ChatIcon {...t}/><span>{name}</span>
                                    {t.pinned && <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-label="Pinned"><path d="M14 2l8 8-3 1-4 4v5l-5-5-7 7-1-1 7-7-5-5h5l4-4z"/></svg>}
                                </button>
                            </div>
                        })}
                    </> : <>
                        <h3>Projects</h3>
                        {projects.map(p=><button key={p.id} onContextMenu={e=>projectMenu(e,p)} title={p.title} aria-label={p.title} onClick={()=>open(p.id)}>
                            <GameIcon {...p}/><span>{p.title}</span>
                        </button>)}
                    </>}
                </div>
                <button aria-label="Settings" aria-current={tab==='Settings'} onClick={()=>open(current?.id,'Settings',selected)}>
                    <GearIcon/><span>Settings</span>
                </button>
            </nav>
            <main>
            {error && <p role="alert">{error}</p>}
            {current ? <Workspace store={store} key={current.id} project={current} tab={tab} thread={selected}
                onChange={update} onChat={()=>open(id,'Chat',selected)}
                onHistory={()=>open(current.id,'History',selected)}
                onDuplicate={()=>duplicate(current)}
                onCreated={created=>{
                    if(route().id!==id || route().thread!==thread || route().tab!=='Chat') return
                    history.replaceState({tab:'Chat',thread:created},'')
                    setRoute(route())
                }}
                onDelete={()=>deleteProject(current)}/> :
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
                    <DashboardHero/>
                    <Composer onSend={(prompt,images,theme) => {
                        const {config,turn} = applyPrompt(prompt,undefined,theme)
                        return create(config,[{...turn,images}])
                    }}/>
                </div>
                <h2 className="projects-heading">Projects ({projects.length})</h2>
                {!projects.length && <div className="empty"><GameIcon/>Your games will appear here.</div>}
                <div className="cards">
                    {projects.map(p => <article className="tile" data-theme={p.theme} key={p.id} onContextMenu={e=>projectMenu(e,p)}>
                        <div className="art"><Cover {...p}/></div>
                        <div className="details">
                            <GameIcon {...p}/>
                            <div>
                                <h3><button className="open-project" onClick={()=>open(p.id)}>{p.title}</button></h3>
                                <span>{p.definition?'Kern course':p.mode} · {p.runs} {p.runs === 1 ? "playtest" : "playtests"}</span>
                            </div>
                        </div>
                        <button className="play-project" onClick={()=>open(p.id,'Play')}>
                            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 2Q3 0 5 1L15 7Q16 8 15 9L5 15Q3 16 3 14Z"/></svg>
                            Play
                        </button>
                    </article>)}
                </div>
                <p className="note">{store.remote?'Projects are saved to your Hoprift account.':'Local projects and chats stay in this browser. Forma islands also use local server storage.'}</p>
                </>}
            </section>}
            </main>
            {menu()}
        </div>
    </>
}
