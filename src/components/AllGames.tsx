import { useState } from 'react'
import { useGallery } from '../lib/gallery'
import { course, packaged } from '../../player/definition'
import { modeLabel, type GameConfig, type Project } from '../lib/model'
import { sharedGame } from '../lib/remix'
import { platform } from '../lib/session'
import { Cover } from './Cover'
import apex from '../art/apex-preview.webp'
import riptide from '../art/riptide-preview.webp'
import castaway from '../art/castaway-preview.webp'
import './all-games.css'

export type Starter = GameConfig & {island?:boolean}
type Entry = {original?:string, image?:string, description:string, game:Starter}

const games:Entry[] = [
    {original:'Apex Rush',image:apex,description:'Drive through three gates in order. Change the time limit to tune the challenge.',
        game:{title:'Switchback',theme:'Sunset',mode:'collect',difficulty:'Normal',definition:course}},
    {original:'Riptide',image:riptide,description:'Dodge a barrage of spikes for 30 seconds. Change the speed or switch to collecting stars.',
        game:{title:'Spike Barrage',theme:'Ocean',mode:'dodge',difficulty:'Hard'}},
    {original:'Castaway',image:castaway,description:'Explore a Forma island by car. Find the gates and add lanterns along the pier.',
        game:{title:'Marea · Lantern Run',theme:'Ocean',mode:'collect',difficulty:'Normal',island:true}},
    {description:'Catch falling stars in a forest at an easy pace.',
        game:{title:'Woodland Stars',theme:'Forest',mode:'collect',difficulty:'Easy'}},
    {description:'Race the clock to catch stars over the sea.',
        game:{title:'Ocean Stars',theme:'Ocean',mode:'collect',difficulty:'Hard'}},
    {description:'Steer clear of spikes against a sunset sky.',
        game:{title:'Sunset Dodge',theme:'Sunset',mode:'dodge',difficulty:'Normal'}},
]

type Props = {
    account?:string
    projects:Project[], busy:boolean, forma:boolean, hash:string,
    copy:(game:Starter)=>void, duplicate:(project:Project)=>void, back:()=>void
}

export function AllGames({account,projects,busy,forma,hash,copy,duplicate,back}:Props) {
    const [query,setQuery]=useState('')
    const {items,failure,saving,visibility,retry}=useGallery(account)
    const shared=sharedGame(hash)
    const entries:Entry[]=shared ? [{game:shared,description:'Shared game · '+modeLabel(shared.playerMode)},...games] : games
    const term=query.trim().toLowerCase()
    const matches=entries.filter(({original,game})=>[original,game.title,game.theme,game.mode,game.difficulty].join(' ').toLowerCase().includes(term))
    const community=items?.filter(({game,mine})=>!mine && game.title.toLowerCase().includes(term))
    const mine=projects.filter(p=>p.title.toLowerCase().includes(term))
    return <section className="library all-games">
        <button className="back" onClick={back}>← My projects</button>
        <div className="row">
            <h1>All games</h1>
            <input type="search" aria-label="Search games" placeholder="Search games" value={query} onChange={e=>setQuery(e.target.value)}/>
        </div>
        <p>Copy a game to your projects and make it your own. The original stays unchanged.</p>
        <p className="note">Hoprift originals include smaller Studio starters. Copying saves the named starter, without the full game’s code or servers.</p>
        {hash.startsWith('#copy=') && !shared && <p role="alert">This game link is invalid. Ask for a new copy link.</p>}
        <div className="cards">
            {matches.map(({game,image,original,description})=>
                <article key={game===shared?'shared':game.title} className="tile" data-theme={game.theme}>
                    <div className="art">{image?<img alt="" src={image}/>:<Cover {...game}/>}</div>
                    <div className="game-info">
                        <small>{original ? original+' · Studio starter' : game===shared?'Shared with you':'Studio game'}</small>
                        <h3>{game.title}</h3>
                        <p>{description}</p>
                    </div>
                    {game.island && !forma
                        ? <p className="unavailable">Requires a Forma-enabled Studio account.</p>
                        : <button className="play-project" disabled={busy} onClick={()=>copy(game)}>Copy to my projects</button>}
                </article>)}
        </div>
        {failure && <p role="alert">{failure} <button onClick={retry}>Retry</button></p>}
        {account && !items && !failure && <p role="status">Loading community games…</p>}
        {community && community.length>0 && <>
            <h2>Community games</h2>
            <div className="cards">{community.map(({game,version},index)=><article className="tile" data-theme={game.theme} key={index}>
                <div className="art"><Cover {...game}/></div>
                <div className="game-info"><small>{modeLabel(game.playerMode)} · v{version}</small>
                    <h3>{game.title}</h3>
                    <p>{game.definition ? 'Switchback · '+game.definition.seconds+'s' : game.theme+' · '+game.mode+' · '+game.difficulty}</p>
                </div>
                <button className="play-project" disabled={busy} onClick={()=>copy(game)}>Copy to my projects</button>
            </article>)}</div>
        </>}
        {!matches.length && !mine.length && !community?.length && <p role="status">No games found. <button className="back" onClick={()=>setQuery('')}>Clear search</button></p>}
        {mine.length>0 && <>
            <h2>My projects</h2>
            {account && <p className="note">Publishing lets everyone in Studio copy this saved version. Chats and scores stay private. Unpublishing removes the listing. Existing copies stay with their owners.</p>}
            <div className="cards">{mine.map(p=>{
                const published=items?.find(item=>item.mine===p.id)?.version
                return <article className="tile" data-theme={p.theme} key={p.id}>
                <div className="art"><Cover {...p}/></div>
                <div className="game-info"><small>{modeLabel(p.playerMode)}</small><h3>{p.title}</h3></div>
                <button className="play-project" disabled={busy} onClick={()=>duplicate(p)}>Duplicate</button>
                {items && !packaged(p.definition) && <div className="visibility">
                    {published && <small>Published v{published}</small>}
                    {published!==p.version && <button disabled={busy||saving} onClick={()=>visibility(p,true)}>Publish v{p.version}</button>}
                    {published && <button disabled={busy||saving} onClick={()=>visibility(p,false)}>Unpublish</button>}
                </div>}
            </article>})}</div>
        </>}
        <a className="back" href={platform+'/games'} target="_blank" rel="noopener">View originals on Hoprift ↗</a>
    </section>
}
