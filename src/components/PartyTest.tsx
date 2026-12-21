import {useEffect,useRef,useState} from 'react'
import {payload,playerOrigin,playerURL} from '../lib/codex'
import {platform} from '../lib/session'
import type {Project} from '../lib/model'
import './party-test.css'

type Seat={name:string,code:string,ready:boolean}
type Lobby={players:Seat[],ready:boolean,host:boolean,started:boolean,ended:boolean}
type Game={source:string,mode:Project['playerMode']}

export function PartyTest({project}:{project?:Project}){
    const [open,setOpen]=useState(false)
    const [social,setSocial]=useState(false)
    const [room,setRoom]=useState<'host'|'join'>()
    const [lobby,setLobby]=useState<Lobby>()
    const [game,setGame]=useState<Game>()
    const [error,setError]=useState('')
    const child=useRef<HTMLIFrameElement>(null)
    const socket=useRef<WebSocket|null>(null)
    const source=project?.codexSource
    const plan=source?.startsWith('hoprift-plan/1\n')?JSON.parse(source.slice(source.indexOf('\n')+1)):undefined
    const canHost=plan&&(project?.playerMode==='multiplayer'||plan.arena.mode==='mission')
    useEffect(()=>{
        if(!room)return
        let live=true,retries=0,timer:number
        function connect(){
            const ws=new WebSocket('wss://studio.hoprift.com/sandbox/room')
            socket.current=ws
            ws.onopen=()=>ws.send(JSON.stringify(room==='host'?{project:project?.id,version:project?.version}:{}))
            ws.onmessage=e=>{
                const data=JSON.parse(e.data)
                if(data.plan){
                    setGame({source:'hoprift-plan/1\n'+JSON.stringify(data.plan),mode:data.mode})
                    setError('')
                }
                if(data.players)setLobby(data)
                if(data.frame)child.current?.contentWindow?.postMessage({frame:data.frame},playerOrigin)
            }
            ws.onclose=e=>{
                if(!live)return
                if(e.code===1006&&retries++<3){
                    setError('Reconnecting…')
                    timer=window.setTimeout(connect,1000)
                    return
                }
                setError(e.code===1008?'No available party session. Check membership and the saved project version.':'Session closed.')
                setRoom(undefined)
            }
        }
        setError('')
        connect()
        return ()=>{
            live=false
            clearTimeout(timer)
            socket.current?.close()
            socket.current=null
            setGame(undefined)
            setLobby(undefined)
        }
    },[room,project?.id,project?.version])
    useEffect(()=>{
        if(!game)return
        function receive(e:MessageEvent){
            const target=child.current?.contentWindow
            if(!target||target!==e.source||e.origin!==playerOrigin||!game)return
            if(e.data==='load')target.postMessage({...payload(game.source,game.mode),remote:true},playerOrigin)
            if(e.data==='failed'){setError('Preview failed.');setRoom(undefined)}
            if(Array.isArray(e.data?.keys)&&socket.current?.readyState===1)socket.current.send(JSON.stringify({keys:e.data.keys}))
        }
        window.addEventListener('message',receive)
        if(child.current)child.current.src=playerURL
        return ()=>window.removeEventListener('message',receive)
    },[game])
    function send(action:string){if(socket.current?.readyState===1)socket.current.send(JSON.stringify({action}))}
    return <section className="party-test" data-open={open}>
        <button onClick={()=>{if(open)setSocial(false);setOpen(!open)}}>{open?'Minimize':'Party & voice'}</button>
        <div hidden={!open}>
            <button onClick={()=>setSocial(!social)}>{social?'Close Social and voice':'Open Social'}</button>
            {social&&<iframe className="party-social" title="Hoprift Social" src={platform+'/account-bridge.html?studio-social'}
                allow={'microphone '+platform+'; autoplay '+platform} onLoad={e=>e.currentTarget.contentWindow?.postMessage('studio.social',platform)}/>}
            {error&&<p role="alert">{error}</p>}
            {!room?<><p>Invite friends through Social. Studio access is required.</p>
                {canHost&&<button onClick={()=>setRoom('host')}>{project?.playerMode==='multiplayer'?'Host match':'Open island to party'}</button>}
                <button onClick={()=>setRoom('join')}>Join party game</button></>:<>
                <button onClick={()=>setRoom(undefined)}>Leave session</button>
                {!lobby&&<p>Connecting…</p>}
                {lobby&&!lobby.started&&<>
                    <h2>Party lobby</h2>
                    <div className="seats">{lobby.players.map(p=><strong key={p.code}><svg width="48" height="54" viewBox="0 0 48 54" aria-hidden="true"><circle cx="24" cy="11" r="10" fill="#ffcd9c"/><path fill={p.ready?"#a0f1d3":"#9381f0"} d="M12 22h24l10 17-6 3-7-10v20H15V32l-7 10-6-3z"/></svg>{p.name}<small>{p.ready?'Ready':'Waiting'}</small></strong>)}</div>
                    <button onClick={()=>send('ready')}>{lobby.ready?'Cancel ready':'Ready'}</button>
                    {lobby.host&&<button disabled={lobby.players.length<2||!lobby.players.every(p=>p.ready)} onClick={()=>send('start')}>Start match</button>}
                </>}
                {lobby?.ended&&<p>Round finished</p>}
                {game&&<iframe hidden={!lobby?.started} ref={child} title="Party game" sandbox="allow-scripts allow-same-origin"/>}
            </>}
        </div>
    </section>
}
