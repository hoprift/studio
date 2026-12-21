import {isIsland,isWorld} from '../../player/definition'
import { useEffect, useRef, useState } from 'react'
import { Player, type Capture } from './Player'
import { Game } from './Game'
import { CodexPlayer } from './CodexPlayer'
import type { Project } from '../lib/model'
import './preview.css'

const paths = {
    capture: 'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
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

type Props = {
    account?:string
    project:Project
    onChange:(next:Project)=>Promise<boolean>
    onRender:(url:string)=>void
    onScreenshot?:(url:string)=>void
    onFix?:(message:string)=>void
}

export function Preview({account, project, onChange,onRender,onScreenshot,onFix}: Props) {
    const root = useRef<HTMLElement>(null)
    const capture = useRef<Capture|null>(null)
    const [captureError,setCaptureError] = useState(false)
    const [round,setRound] = useState(0)
    const [fullscreen,setFullscreen] = useState(false)
    const [expanded,setExpanded] = useState(false)
    useEffect(()=>{
        if (!captureError) return
        const timer=window.setTimeout(()=>setCaptureError(false),4000)
        return ()=>clearTimeout(timer)
    },[captureError])

    function returnToChat() {
        if (document.fullscreenElement===root.current) void document.exitFullscreen().catch(()=>{})
        setExpanded(false)
    }

    function screenshot() {
        function attach(url?:string) {
            setCaptureError(!url)
            if (!url) return
            returnToChat()
            onScreenshot?.(url)
        }
        if (capture.current) return capture.current(attach)
        const canvas=root.current?.querySelector('canvas')
        let url:string|undefined
        try { url=canvas?.toDataURL('image/jpeg',.9) } catch { /* Report below */ }
        attach(url)
    }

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
        if (expanded || fullscreen) returnToChat()
        else {
            try {
                await root.current!.requestFullscreen()
            } catch {
                // Some mobile browsers only support fullscreen video.
                setExpanded(true)
            }
        }
        root.current?.querySelector<HTMLElement>('canvas[tabindex="0"],iframe')?.focus({preventScroll:true})
    }

    return <section className="play-preview" data-expanded={expanded} ref={root} aria-label="Live preview"
        data-best={project.best} data-seconds={project.definition?.seconds}
        data-revision={isIsland(project.definition)||isWorld(project.definition)?project.definition.pin.world.revision:undefined}>
        <div className="preview-toolbar">
            <h2>Live preview</h2>
            <div className="preview-controls">
                {onScreenshot && !project.codexSource && <Control label="Attach screenshot to chat" icon="capture" onClick={screenshot}/>}
                <Control label="Restart preview" icon="restart" onClick={() => setRound(n => n+1)}/>
                <Control label={fullscreen || expanded ? 'Exit fullscreen' : 'Enter fullscreen'}
                    icon={fullscreen || expanded ? 'shrink' : 'expand'} onClick={toggleFullscreen}/>
            </div>
        </div>
        {captureError && <p className="capture-error" role="alert">Couldn’t capture this frame. Wait for the preview or restart it.</p>}
        <div className="preview-viewport">
            <div className="preview-screen">
                {project.codexSource ? <CodexPlayer key={round+'-'+project.codexSource} source={project.codexSource} mode={project.playerMode} onRender={onRender}/> :
                project.definition ? <Player capture={capture} onFix={onFix && (message=>{returnToChat();onFix(message)})}
                    onRender={onRender} key={project.id+round+'-'+project.definition.seconds+project.definition.pin.manifestHash} account={account} id={project.id} definition={project.definition}
                    onStart={() => onChange({...project,runs:project.runs+1})}
                    onFinish={score => onChange({...project,best:Math.max(project.best,score)})}/> :
                <Game onRender={onRender} key={round} game={project}
                    onStart={() => onChange({...project,runs:project.runs+1})}
                    onFinish={score => onChange({...project,best:Math.max(project.best,score)})}/>}
            </div>
        </div>
    </section>
}
