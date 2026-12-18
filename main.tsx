import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { platform, watchProfile } from './session'
import { readProjects, type Profile, type GameConfig, type Project } from './model'
import './style.css'
import { Cover } from './Cover'
import { PlayerAvatar } from './PlayerAvatar'
import { Composer, Workspace } from './Workspace'
import { applyPrompt } from './prompt'

const home = platform + '/'
function sessionId() {
    return location.hash.match(/^#session\/(.+)$/)?.[1]
}
const number = new Intl.NumberFormat('en-US')

function Studio({user}:{user:Profile}) {
    const key = 'hoprift.studio.v1.' + user.code
    const [projects,setProjects] = useState<Project[] | null>(() => {
        try { return readProjects(key) } catch { return null }
    })
    const [error,setError] = useState('')
    const [id,setId] = useState(sessionId)
    useEffect(() => {
        function navigate() { setId(sessionId()) }
        window.addEventListener('hashchange',navigate)
        return () => window.removeEventListener('hashchange',navigate)
    },[])
    const [editing,setEditing] = useState(false)
    const [query,setQuery] = useState('')
    useEffect(() => {
        function sync(event:StorageEvent) {
            if (event.key && event.key !== key) return
            try { setProjects(readProjects(key)) } catch { setProjects(null) }
        }
        window.addEventListener('storage',sync)
        return () => window.removeEventListener('storage',sync)
    },[key])
    useEffect(() => { window.scrollTo(0,0) },[id])
    if (!projects) return <p role="alert">Couldn’t read your local games. Check browser storage and reload.</p>
    function persist(next:Project[]) {
        try {
            localStorage.setItem(key,JSON.stringify(next))
            setProjects(next)
            setError('')
            return true
        } catch {
            setError('Changes could not be saved. Check your browser storage and try again.')
            return false
        }
    }
    function open(id:string, edit=false) {
        setEditing(edit)
        location.hash = 'session/' + id
    }
    function create(config:GameConfig, chat:Project['chat'] = []) {
        const {title,theme,mode,difficulty} = config
        const project = {title,theme,mode,difficulty,chat,id:crypto.randomUUID(),updated:Date.now(),runs:0,best:0}
        if (!persist([project,...projects!])) return false
        setQuery('')
        open(project.id)
        return true
    }
    function duplicate(project:Project) {
        create({...project,title:project.title.slice(0,41)+' (copy)'})
    }
    const current = projects.find(p => p.id === id)
    const runs = projects.reduce((sum,p) => sum+p.runs,0)
    const visible = projects.filter(p => p.title.toLowerCase().includes(query.trim().toLowerCase()))
    return <>
        {error && <p role="alert">{error}</p>}
        {current ? <Workspace key={current.id} project={current} initialEdit={editing}
            onChange={next => persist([next,...projects.filter(p => p.id !== current.id)])}
            onDuplicate={() => duplicate(current)}
            onBack={() => { location.hash = '' }}/> :
            <section className="library">
                <h1>My games</h1>
                <p className="note">Games and playtests are saved in this browser only.</p>
                <div className="metrics">
                    <div><i className="coin" aria-hidden="true">T</i><div>Tokens<strong>{number.format(user.credits)}</strong></div></div>
                    <div><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 19v-5m7 5V5m7 14V9"/></svg></i>
                        <div>Usage<strong>{number.format(runs)} <small>{runs === 1 ? "playtest" : "playtests"}</small></strong></div></div>
                    <div><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 6 5 5 4-7 4 7 5-5-2 12H5z"/></svg></i>
                        <div>Plan<strong>{user.plan}</strong></div><a href={home+'#pricing'}>View plans ↗</a></div>
                </div>
                <Composer onSend={prompt => {
                    const {config,turn} = applyPrompt(prompt)
                    return create(config,[turn])
                }}/>
                <div className="row">
                    <h2>Projects ({projects.length})</h2>
                    <input type="search" placeholder="Search games" aria-label="Search games" value={query} onChange={e => setQuery(e.target.value)}/>
                </div>
                {!projects.length && <p className="note">Your games will appear here. Describe your first game above.</p>}
                <div className="cards">
                    {visible.map(p => <article className="tile" key={p.id}>
                        <button className="open" onClick={() => open(p.id)}>
                            <div className="art"><Cover {...p}/></div>
                            <div className="details"><h3>{p.title}</h3><span>{p.mode} · {p.runs} {p.runs === 1 ? "playtest" : "playtests"}</span></div>
                        </button>
                        <div className="tools">
                            <button onClick={() => open(p.id)}>▶ Play</button>
                            <button onClick={() => open(p.id,true)}>Edit</button>
                            <button onClick={() => duplicate(p)}>Duplicate</button>
                            <button onClick={() => {
                                if (confirm('Delete “'+p.title+'” and its playtest history?')) persist(projects.filter(item => item.id !== p.id))
                            }}>Delete</button>
                        </div>
                    </article>)}
                </div>
                {!!projects.length && !visible.length && <p>No matching games. <button className="back" onClick={() => setQuery('')}>Clear search</button></p>}
            </section>}
    </>
}

function App() {
    const [user,setUser] = useState<Profile | null | 'loading' | 'error'>('loading')
    useEffect(() => watchProfile(setUser),[])
    const account = typeof user === 'object' && user
    return <>
        <header><div className="shell">
            <a className="logo" href={home}><svg viewBox="0 0 52 50" aria-hidden="true">
                <path fill="currentColor" d="M10 19C3-1 16-6 21 9l2 7h5l4-10c6-12 17-5 10 13C59 32 49 49 26 49S-7 32 10 19"/>
                <path stroke="var(--purple)" strokeWidth="4.6" strokeLinecap="round" d="M18 30v5m16-5v5"/>
            </svg>hoprift</a><b>Studio</b>
            <a className="profile" href={home+'#profile'}>
                {account && <PlayerAvatar code={account.code}/>}
                <span>{account ? account.name : 'Profile'}</span>
            </a>
        </div></header>
        <main className="shell">{account ? <Studio key={account.code} user={account}/> :
            user === 'loading' ? <p>Opening Studio…</p> : user === 'error' ?
            <p>Couldn’t load your account. <button className="back" onClick={() => location.reload()}>Retry</button></p> :
            <><h1>Your game studio</h1><p>Sign in to create and play your own games.</p><a className="action primary" href={home+'#profile'}>Sign in on Hoprift ↗</a></>}
        </main>
    </>
}
if (import.meta.env.PROD && location.hostname.endsWith('.vercel.app')) {
    location.replace('https://studio.hoprift.ahsmus.com/')
} else {
    createRoot(document.getElementById('root')!).render(<App/>)
}
