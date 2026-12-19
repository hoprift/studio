import {isIsland,isWorld} from './player/definition'
import { useEffect, useRef, useState } from 'react'
import { Player } from './Player'
import { Game } from './Game'
import type { Project } from './model'
import './preview.css'

const paths = {
    desktop: 'M4 3h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V5q0-2 2-2ZM12 17v4m-5 0h10',
    phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2ZM11 18h2',
    restart: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
    expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    shrink: 'M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6',
}

function Control({label, icon, active, onClick}: {
    label:string, icon:keyof typeof paths, active?:boolean, onClick:()=>void
}) {
    return <button type="button" aria-label={label} title={label} aria-pressed={active} onClick={onClick}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={paths[icon]}/>
        </svg>
    </button>
}

export function Preview({account, project, onChange}: {account?:string, project:Project, onChange:(next:Project)=>Promise<boolean>}) {
    const root = useRef<HTMLElement>(null)
    const [phone,setPhone] = useState(false)
    const [round,setRound] = useState(0)
    const [fullscreen,setFullscreen] = useState(false)
    const [expanded,setExpanded] = useState(false)

    useEffect(() => {
        function sync() { setFullscreen(document.fullscreenElement === root.current) }
        document.addEventListener('fullscreenchange',sync)
        return () => document.removeEventListener('fullscreenchange',sync)
    },[])

    useEffect(() => {
        if (!expanded) return
        function close(event:KeyboardEvent) {
            if (event.key === 'Escape') setExpanded(false)
        }
        document.addEventListener('keydown',close)
        return () => document.removeEventListener('keydown',close)
    },[expanded])

    async function toggleFullscreen() {
        if (expanded) return setExpanded(false)
        if (fullscreen) return document.exitFullscreen()
        try {
            await root.current!.requestFullscreen()
        } catch {
            // Some mobile browsers only support fullscreen video.
            setExpanded(true)
        }
    }

    return <section className="play-preview" data-expanded={expanded} ref={root} aria-label="Live preview">
        <div className="preview-toolbar">
            <h2>Live preview</h2>
            <div className="preview-controls">
                <div role="group" aria-label="Preview size">
                    <Control label="Desktop preview" icon="desktop" active={!phone} onClick={() => setPhone(false)}/>
                    <Control label="Phone preview" icon="phone" active={phone} onClick={() => setPhone(true)}/>
                </div>
                <Control label="Restart preview" icon="restart" onClick={() => setRound(n => n+1)}/>
                <Control label={fullscreen || expanded ? 'Exit fullscreen' : 'Enter fullscreen'}
                    icon={fullscreen || expanded ? 'shrink' : 'expand'} onClick={toggleFullscreen}/>
            </div>
        </div>
        <div className="preview-viewport">
            <div className="preview-screen" data-phone={phone}>
                {project.definition ? <Player key={project.id+round+'-'+project.definition.seconds+project.definition.pin.manifestHash} account={account} id={project.id} definition={project.definition}
                    onStart={() => onChange({...project,runs:project.runs+1})}
                    onFinish={score => onChange({...project,best:Math.max(project.best,score)})}/> :
                <Game key={round} game={project}
                    onStart={() => onChange({...project,runs:project.runs+1})}
                    onFinish={score => onChange({...project,best:Math.max(project.best,score)})}/>}
            </div>
        </div>
        <div className="preview-stats">
            <span>{project.definition ? (isWorld(project.definition)?'World r'+project.definition.pin.world.revision+' · ':isIsland(project.definition)?'Marea r'+project.definition.pin.world.revision+' · ':'Switchback · ')+project.definition.seconds+'s · ↑ Drive · ↓ Reverse · ← → Steer' : `${project.theme} · ${project.mode} · ${project.difficulty}`}</span>
            <span>{project.runs} {project.runs === 1 ? 'playtest' : 'playtests'}</span>
            <strong>Best score {project.best}</strong>
        </div>
    </section>
}
