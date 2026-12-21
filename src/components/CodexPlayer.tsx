import {useEffect,useRef,useState} from 'react'
import {payload,playerOrigin,playerURL} from '../lib/codex'
import type {Project} from '../lib/model'

export function CodexPlayer({source,mode,onRender}:{source:string,mode:Project['playerMode'],onRender:(url:string)=>void}){
    const frame=useRef<HTMLIFrameElement>(null)
    const render=useRef(onRender)
    render.current=onRender
    const [error,setError]=useState(false)
    useEffect(()=>{
        const child=frame.current!
        function receive(e:MessageEvent){
            if(e.origin!==playerOrigin||e.source!==child.contentWindow)return
            if(e.data==='load')child.contentWindow?.postMessage(payload(source,mode),playerOrigin)
            if(e.data==='failed')setError(true)
            const image=e.data?.render
            if(typeof image==='string'&&image.startsWith('data:image/jpeg;base64,')&&image.length<1000000)render.current(image)
        }
        window.addEventListener('message',receive)
        child.src=playerURL
        return ()=>window.removeEventListener('message',receive)
    },[source,mode])
    return error?<p role="alert">Preview unavailable. Restart the preview or describe a fix in chat.</p>:
        <iframe ref={frame} title="Codex game" sandbox="allow-scripts allow-same-origin"/>
}
