import { AllGames, type Starter } from './components/AllGames'
import { BuildActivity } from './components/BuildFeed'
import {clearProjectData,contextFor,saveContext,type Activity,type Generation} from './lib/studioData'
import type {Version} from './lib/model'
import { DashboardHero } from './components/DashboardHero'
import { GameIcon, SidebarIcon } from '@hoprift/components/icons/studio'
import { DeleteDialog } from '@hoprift/components/studio'
import {isIsland,isWorld} from '../player/definition'
import {worldPrompt,islandPrompt,makeWorld,makeIsland} from './lib/island'
import { useEffect, useRef, useState } from 'react'
import { platform } from './lib/session'
import { modeLabel, type PlayerMode, revise, versionsOf, type Profile, type GameConfig, type Project } from './lib/model'
import { Cover } from './components/Cover'
import { Header } from './components/Header'
import { StudioSkeleton } from './components/StudioSkeleton'
import { Composer } from './components/Composer'
import { Workspace, type Tab } from './components/Workspace'
import { applyPrompt } from './lib/prompt'
import { Store, copyTitle } from './lib/store'
import {codexHost,generate} from './lib/codex'
import {PartyTest} from './components/PartyTest'
import { ContextMenu, ChatIcon, chatName, type Popup } from './components/ContextMenu'
import type { ChatOptions, Thread } from './lib/model'

const home = platform + '/'
const defaultPlayerMode:PlayerMode = 'multiplayer'
function route() {
    const legacy = location.hash.match(/^#session\/([\w-]+)$/)?.[1]
    if (legacy) history.replaceState(null,'','/project/'+legacy)
    const value=location.pathname.match(/^\/project\/([^/]+)\/?$/)?.[1]
    let id=value
    try {if(value) id=decodeURIComponent(value)} catch { /* malformed link stays unavailable */ }
    return {id,gallery:location.pathname==='/games',hash:location.hash,
        tab:(history.state?.tab ?? 'Chat') as Tab, thread:String(history.state?.thread ?? '')}
}

export function Studio({user}:{user:Profile}) {
    const [playerMode,setPlayerMode]=useState<PlayerMode>(defaultPlayerMode)
    const [store]=useState(()=>new Store(user.code,user.studioApi===1))
    const [projects,setProjects] = useState<Project[] | null>(null)
    const live=useRef(true)
    const saving=useRef(false)
    const [job,setJob]=useState<{project?:string,activity:Activity}>()
    const stop=useRef<AbortController|null>(null)
    const [canStop,setCanStop]=useState(false)
    const retryCreate=useRef<()=>void>(undefined)
    const [busy,setBusy]=useState(false)
    const [error,setError] = useState('')
    const [{id,tab,thread,gallery,hash},setRoute] = useState(route)
    const [expanded,setExpanded] = useState(false)
    const [popup,setPopup]=useState<Popup>()
    const [deletion,setDeletion]=useState<{kind:'project'|'chat',name:string,run:()=>void}>()
    useEffect(() => {
        function navigate() { setPlayerMode(defaultPlayerMode); setDeletion(undefined); setPopup(undefined); setRoute(route()); setExpanded(false) }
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
            stop.current?.abort()
            window.removeEventListener('storage',sync)
        }
    },[store])
    useEffect(()=>{window.scrollTo(0,0)},[id,tab,thread,gallery,hash])
    if (!projects) return error ? <p role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></p> : <StudioSkeleton/>
    async function write(task:(step:(label:string)=>void,commit:()=>void)=>Promise<void>,generation?:Generation,project?:string) {
        if (saving.current) {
            setError('Still saving. Please repeat your last change.')
            return false
        }
        saving.current=true
        setBusy(true)
        setError('')
        const controller=new AbortController()
        let activity:Activity={started:Date.now(),steps:[],tokens:generation?.model?undefined:0}
        function report(change:Partial<Activity>,owner=project) {
            if(!generation || !live.current) return
            activity={...activity,...change}
            setJob({project:owner,activity})
        }
        function step(label:string) {
            controller.signal.throwIfAborted()
            report({steps:[...activity.steps,label]})
        }
        function commit(){
            step(generation?.mode==='ask'?'Save conversation':'Save project')
            stop.current=null
            setCanStop(false)
        }
        try {
            if(generation){
                stop.current=controller
                setCanStop(true)
                step(generation.mode==='ask'?'Read project details':'Interpret prompt')
                if(generation.model && generation.model!=='codex') throw Error('This model requires a Sandbox connection.')
                // Allow the browser to paint the pending request before starting work.
                await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
                controller.signal.throwIfAborted()
            }
            await task(step,commit)
            report({ended:Date.now()},project??route().id)
            return live.current
        } catch(e) {
            const message=e instanceof Error ? e.message : 'Changes could not be saved.'
            if(generation) report({ended:Date.now(),cancelled:controller.signal.aborted,error:controller.signal.aborted?undefined:message})
            else setError(message)
            return false
        } finally {
            stop.current=null
            setCanStop(false)
            saving.current=false
            setBusy(false)
        }
    }
    function open(id?:string,tab:Tab='Chat',thread='') {
        if (!live.current) return
        setPlayerMode(defaultPlayerMode)
        history.pushState({tab,thread},'',id ? '/project/'+encodeURIComponent(id) : (import.meta.env.DEV && user.code==='offline' ? '/?local' : '/'))
        setRoute(route())
        setExpanded(false)
    }
    function create(config:GameConfig & {playerMode:PlayerMode}, chat:Project['chat'] = []) {
        const {title,playerMode,theme,mode,difficulty,definition} = config
        let project:Project = {title,playerMode,theme,mode,difficulty,definition,chat,id:crypto.randomUUID(),updated:Date.now(),runs:0,best:0}
        retryCreate.current=()=>create(config,chat)
        return write(async(step,commit)=>{
            const prompt=chat[0]?.prompt
            const ai=chat[0]?.model==='codex'
            if(ai){
                project.title=Array.from(prompt!.trim().split('\n')[0]).slice(0,46).join('')
                project=await generate(project,chat[0],[],'',step,stop.current!.signal)
            }
            const island=!ai && (store.remote || (import.meta.env.DEV && user.code==='offline')) && !!prompt && islandPrompt(prompt)
            const world=!ai && !island && (store.remote || (import.meta.env.DEV && user.code==='offline')) && !!prompt && worldPrompt(prompt)
            if(world){
                if(!store.remote){
                    step('Build Forma world')
                    const def=await makeWorld(project.id,undefined,undefined,prompt,stop.current?.signal)
                    project.definition=def
                    project.title=def.layout.name
                }
                chat[0].reply='Forma built the world. Try a playtest or describe a change.'
            }
            if(island){
                if(!store.remote) {
                    step('Build Forma island')
                    project.definition=await makeIsland(project.id,false,undefined,stop.current?.signal)
                }
                project.title='Marea · Lantern Run'
                project.theme='Ocean'
                chat[0].reply='Marea · Village, harbour, six lanterns and three gates. Try “Add four lanterns at the pier”.'
            }
            commit()
            const created=await store.save('create',project,undefined,island?'marea':world?{prompt}:undefined)
            loaded([created,...projects!])
            open(created.id,world||island?'Chat':created.definition?'Play':'Chat')
        },{prompt:chat[0].prompt,mode:'build',model:chat[0].model})
    }
    function browse() {
        history.pushState(null,'',user.code==='offline' && import.meta.env.DEV ? '/games?local' : '/games')
        setRoute(route())
        setExpanded(false)
    }
    function copyGame(game:Starter) {
        return write(async()=>{
            const {title,playerMode='singleplayer',mode,theme,difficulty,definition}=game
            const project:Project={id:crypto.randomUUID(),title:copyTitle(title,projects!),playerMode,mode,theme,difficulty,
                definition,runs:0,best:0,updated:Date.now(),chat:[]}
            if(game.island && !store.remote) project.definition=await makeIsland(project.id)
            const saved=await store.save('create',project,undefined,game.island?'marea':undefined)
            loaded([saved,...projects!])
            open(saved.id)
        })
    }
    function duplicate(project:Project,version?:Version) {
        return write(async()=>{
            const source=version ? {...project,...version.config,id:project.id} : project
            const historic=store.remote && version && version.number!==project.version
            if(historic && (isIsland(source.definition)||isWorld(source.definition))) throw Error('Restore this course before duplicating it.')
            const {title,playerMode,theme,mode,difficulty,definition}=source
            let copy=historic ? await store.save('create',{id:crypto.randomUUID(),title:copyTitle(title,projects!),playerMode,theme,mode,difficulty,definition,codexSource:source.codexSource,runs:0,best:0,updated:Date.now(),chat:[]})
                : await store.save('duplicate',source)
            if(store.remote) {
                const title=copyTitle(source.title,projects!)
                if(copy.title!==title) {
                    // The account bridge duplicates by ID and cannot take a title.
                    loaded([copy,...projects!])
                    copy=await store.save('update',{...copy,title})
                }
            }
            loaded([copy,...projects!])
            saveContext(store,copy,contextFor(store,project))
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
    function update(next:Project,restore?:number,lighting?:{extra?:boolean,prompt:string},generation?:Generation) {
        return write(async(step,commit)=>{
            if(generation?.edit){
                const {turn,history}=generation.edit
                const built=await generate(next,turn,history,contextFor(store,next),step,stop.current!.signal)
                next=turn.mode==='ask'?next:revise(next,built,turn.prompt)
            }
            if(!store.remote && lighting) step('Update Forma scene')
            if(!store.remote&&lighting&&isWorld(next.definition)){
                const base=Math.max(next.worldHead??0,...versionsOf(next).map(v=>v.config.definition?.pin.world.revision??0))
                const changed=await makeWorld(next.id,next.definition.layout,{base,revision:next.definition.pin.world.revision},lighting.prompt)
                next=revise(next,{...next,definition:{...changed,seconds:next.definition.seconds}},lighting.prompt)
                next.worldHead=changed.pin.world.revision
            }
            if(!store.remote && lighting && isIsland(next.definition)){
                const base=Math.max(next.worldHead??0,...versionsOf(next).map(v=>v.config.definition?.pin.world.revision??0))
                const changed=await makeIsland(next.id,lighting.extra,{base,revision:next.definition.pin.world.revision})
                next=revise(next,{...next,definition:{...changed,seconds:next.definition.seconds}},lighting.prompt)
                next.worldHead=changed.pin.world.revision
            }
            // Forma may already have written a revision. Keep its head for the next edit,
            // while the visible game and chat stay on the last accepted checkpoint.
            if(!store.remote && lighting && current && stop.current?.signal.aborted) {
                const retained=await store.save('update',{...current,worldHead:next.worldHead})
                loaded([retained,...projects!.filter(p=>p.id!==retained.id)])
            }
            commit()
            const saved=await store.save(restore && store.remote?'restore':'update',next,restore,lighting&&isWorld(next.definition)?{prompt:lighting.prompt}:lighting?.extra)
            loaded([saved,...projects!.filter(p=>p.id!==saved.id)])
        },generation,next.id)
    }
    function newChat() {
        open(id,'Chat','new')
        requestAnimationFrame(()=>document.getElementById('idea')?.focus())
    }
    function deleteProject(project:Project) {
        setDeletion({kind:'project',name:project.title,run:()=>write(async()=>{
            await store.save('delete',project)
            void clearProjectData(store,project)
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
        {deletion && <DeleteDialog kind={deletion.kind} detail={deletion.kind==='project'?' and all its chats and history':undefined} name={deletion.name} onCancel={()=>setDeletion(undefined)}
            onConfirm={()=>{setDeletion(undefined); deletion.run()}}/>}
        {codexHost&&store.remote&&<PartyTest key={current?.id} project={current}/>}
        <Header account={user} runs={runs}>
            {current && <div className="project-title">
                <GameIcon {...current}/>
                <div style={{minWidth:0}}>
                    <h1 title={current.title}>{current.title}</h1>
                    <small>{modeLabel(current.playerMode)}{current.playerMode==='multiplayer' && ' · Solo preview'}</small>
                </div>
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
                <button aria-label="All games" title="All games" aria-current={gallery} onClick={browse}>
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        {[1,11].flatMap(x=>[1,11].map(y=><rect key={x+'-'+y} x={x} y={y} width="7" height="7" rx="2"/>))}
                    </svg>
                    <span>All games</span>
                </button>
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
                {current && (['Assets','Context','History'] as const).map(name=>
                    <button key={name} aria-label={name} title={name} aria-current={tab===name} onClick={()=>open(id,name,selected)}>
                        <SidebarIcon name={name}/><span>{name}</span>
                    </button>)}
                <button aria-label="Settings" title="Settings" aria-current={tab==='Settings'} onClick={()=>open(current?.id,'Settings',selected)}>
                    <SidebarIcon name="Settings"/><span>Settings</span>
                </button>
            </nav>
            <main>
            {error && <p role="alert">{error}</p>}
            {gallery ? <AllGames account={store.remote?user.code:undefined} projects={projects} busy={busy} hash={hash} forma={store.remote || (import.meta.env.DEV && user.code==='offline')}
                copy={copyGame} duplicate={duplicate} back={()=>open()}/> : current ? <Workspace store={store} key={current.id} project={current} tab={tab} thread={selected}
                onDuplicate={version=>duplicate(current,version)}
                activity={job?.project===current.id?job.activity:undefined}
                generating={busy && job?.project===current.id && !job.activity.ended}
                onStop={canStop?()=>stop.current?.abort():undefined}
                onChange={update} onChat={()=>open(id,'Chat',selected)}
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
                    <p>Choose a project to rename or delete it.</p>
                    {projects.map(p=><button className="entry" key={p.id} onClick={()=>open(p.id,'Settings')}>{p.title} →</button>)}
                </> : <>
                <div className="intro">
                    <DashboardHero value={playerMode} disabled={busy} onSelect={mode=>{setPlayerMode(mode); setJob(undefined); retryCreate.current=undefined}}/>
                    {job && !job.project && <BuildActivity activity={job.activity} onRetry={retryCreate.current}/>}
                    <Composer initialText={new URLSearchParams(location.search).get('prompt') ?? ''} generating={busy && !job?.project} onStop={canStop?()=>stop.current?.abort():undefined} onSend={(prompt,images,theme,options) => {
                        const {config,turn} = applyPrompt(prompt,undefined,theme,'',playerMode)
                        return create({...config,playerMode},[{...turn,images,...options,theme,tokens:options.model?undefined:0}])
                    }}/>
                </div>
                <div className="row projects-heading">
                    <h2>Projects ({projects.length})</h2>
                    <button className="browse-games" onClick={browse}>Browse all games →</button>
                </div>
                {!projects.length && <div className="empty"><GameIcon/>Your games will appear here.</div>}
                <div className="cards">
                    {projects.map(p => <article className="tile" data-theme={p.theme} key={p.id} onContextMenu={e=>projectMenu(e,p)}>
                        <div className="art"><Cover {...p}/></div>
                        <div className="details">
                            <GameIcon {...p}/>
                            <div>
                                <h3><button className="open-project" onClick={()=>open(p.id)}>{p.title}</button></h3>
                                <span>{modeLabel(p.playerMode)} · {p.definition?'Kern course':p.mode} · {p.runs} {p.runs === 1 ? "playtest" : "playtests"}</span>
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
