import {isIsland,isWorld} from '../../player/definition'
import { useEffect, useRef, useState } from 'react'
import { Player } from './Player'
import { Game } from './Game'
import type { Project } from '../lib/model'
import './preview.css'

const paths = {
    restart: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
    expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    shrink: 'M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6',
}

function Control({label, icon, onClick}: {
    label:string, icon:keyof typeof paths, onClick:()=>void
}) {
    return <button type="button" aria-label={label} title={label} onClick={onClick}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={paths[icon]}/>
        </svg>
    </button>
}

export function Preview({account, project, onChange,onRender}: {onRender:(url:string)=>void, account?:string, project:Project, onChange:(next:Project)=>Promise<boolean>}) {
    const root = useRef<HTMLElement>(null)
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

    return <section className="play-preview" data-expanded={expanded} ref={root} aria-label="Live preview"
        data-best={project.best} data-seconds={project.definition?.seconds}
        data-revision={isIsland(project.definition)||isWorld(project.definition)?project.definition.pin.world.revision:undefined}>
        <div className="preview-toolbar">
            <h2>Live preview</h2>
            <div className="preview-controls">
                <Control label="Restart preview" icon="restart" onClick={() => setRound(n => n+1)}/>
                <Control label={fullscreen || expanded ? 'Exit fullscreen' : 'Enter fullscreen'}
                    icon={fullscreen || expanded ? 'shrink' : 'expand'} onClick={toggleFullscreen}/>
            </div>
        </div>
        <div className="preview-viewport">
            <div className="preview-screen">
                {project.definition ? <Player onRender={onRender} key={project.id+round+'-'+project.definition.seconds+project.definition.pin.manifestHash} account={account} id={project.id} definition={project.definition}
                    onStart={() => onChange({...project,runs:project.runs+1})}
                    onFinish={score => onChange({...project,best:Math.max(project.best,score)})}/> :
                <Game onRender={onRender} key={round} game={project}
                    onStart={() => onChange({...project,runs:project.runs+1})}
                    onFinish={score => onChange({...project,best:Math.max(project.best,score)})}/>}
            </div>
        </div>
    </section>
}
