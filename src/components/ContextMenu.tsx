import {useLayoutEffect, useRef, useState} from 'react'
import type {ChatOptions, Project, Thread} from '../lib/model'
import './context.css'

const shapes = {
    Chat:'M21 13a5 5 0 0 1-5 5H9l-6 4V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5z M8 9h8 M8 13h5',
    Star:'M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1z',
    Bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
    Heart:'M12 21L3.5 12C-2 5 7 0 12 7c5-7 14-2 8.5 5z',
    Cube:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5M12 12v10',
    Code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
    Flag:'M5 22V4c6-5 9 5 15 0v10c-6 5-9-5-15 0',
    Music:'M9 18V5l12-3v13M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    Sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    Mountain:'M2 20L11 4l5 9 2-3 5 10zM7 11l3 2 2-2 3 2',
}
const colors = {Default:'currentColor',Lilac:'#bb99ff',Blue:'#76baff',Mint:'#62e5bb',Lime:'#bce973',Gold:'#ffda58',Orange:'#ff9d67',Pink:'#ff87ba'}

export function ChatIcon({icon='Chat',color='Default'}:ChatOptions) {
    return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
        stroke={Object.hasOwn(colors,color)?colors[color as keyof typeof colors]:'currentColor'} aria-hidden="true">
        <path d={Object.hasOwn(shapes,icon)?shapes[icon as keyof typeof shapes]:shapes.Chat}/>
    </svg>
}

export function chatName(t:Thread) {
    return t.name || t.turns[0]?.prompt || 'New conversation'
}

type Action = {label:string,run:()=>void}
export type Popup = {x:number,y:number, picker?:boolean} & ({chat:Thread}|{project:Project})

export function ContextMenu({popup,close,actions,rename,customize,remove}:{
    popup:Popup, close:()=>void, actions:Action[], rename:(name:string)=>void,
    customize?:(options:ChatOptions)=>void, remove:()=>void
}) {
    const chat='chat' in popup ? popup.chat : undefined
    const name='project' in popup ? popup.project.title : chatName(popup.chat)
    const [view,setView]=useState(popup.picker?'picker':'actions')
    const [icon,setIcon]=useState(chat?.icon ?? 'Chat')
    const [color,setColor]=useState(chat?.color ?? 'Default')
    const dialog=useRef<HTMLDialogElement>(null)
    useLayoutEffect(()=>{
        const el=dialog.current!
        el.showModal()
        function place(){
            el.style.left=Math.max(8,Math.min(popup.x,innerWidth-el.offsetWidth-8))+'px'
            el.style.top=Math.max(8,Math.min(popup.y,innerHeight-el.offsetHeight-8))+'px'
        }
        place()
        el.querySelector('input')?.select()
        window.addEventListener('resize',place)
        return ()=>{window.removeEventListener('resize',place); el.close()}
    },[popup,view])
    function run(action:()=>void){close(); action()}
    return <dialog ref={dialog} className="studio-menu" aria-label={chat?'Chat options':'Project options'}
        onCancel={close} onContextMenu={e=>e.preventDefault()} onClick={e=>{if(e.target===dialog.current) close()}}>
        <div>
            {view==='actions' && <>
                {actions.map(a=><button key={a.label} onClick={()=>run(a.run)}>{a.label}</button>)}
                <button onClick={()=>setView('rename')}>Rename</button>
                {chat && <button onClick={()=>setView('picker')}>Icon &amp; color <ChatIcon {...chat}/></button>}
                <button className="danger" onClick={()=>run(remove)}>Delete {chat?'chat':'project'}</button>
            </>}
            {view==='rename' && <form onSubmit={e=>{
                e.preventDefault()
                const title=String(new FormData(e.currentTarget).get('title')).trim()
                if(title) run(()=>rename(title))
            }}>
                <label>Rename {chat?'chat':'project'}
                    <input name="title" autoFocus required pattern=".*\S.*" maxLength={chat?100:48} defaultValue={name.slice(0,chat?100:48)}/>
                </label>
                <footer><button type="button" onClick={close}>Cancel</button><button>Save</button></footer>
            </form>}
            {view==='picker' && <>
                <strong>Icon</strong>
                <div className="shape-grid">{Object.keys(shapes).map(key=><button key={key} title={key} aria-label={key}
                    aria-pressed={key===icon} onClick={()=>setIcon(key)}><ChatIcon icon={key} color={color}/></button>)}</div>
                <strong>Color</strong>
                <div className="color-grid">{Object.entries(colors).map(([key,value])=><button key={key} title={key} aria-label={key}
                    aria-pressed={key===color} onClick={()=>setColor(key)}><i style={{background:value}}/></button>)}</div>
                <footer><button onClick={close}>Cancel</button><button onClick={()=>run(()=>customize?.({icon,color}))}>Apply</button></footer>
            </>}
        </div>
    </dialog>
}
