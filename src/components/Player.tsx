import {packaged} from '../../player/definition'
import {request} from '../lib/session'
import {islandFiles} from '../lib/island'
import { useEffect, useRef, useState } from 'react'
import { validDefinition, type Definition } from '../../player/definition'

const origin=import.meta.env.DEV ? (import.meta.env.LOCAL_PLAYER || 'http://localhost:5195') : 'https://preview.hoprift.ahsmus.com'
type Props={onRender:(url:string)=>void,account?:string,id:string,definition:Definition,onStart:()=>void,onFinish:(score:number)=>void}

export function Player(props:Props) {
    const frame=useRef<HTMLIFrameElement>(null)
    const callbacks=useRef(props)
    callbacks.current=props
    const [error,setError]=useState(false)
    useEffect(()=>{
        const child=frame.current!
        const {id,definition,account}=callbacks.current
        if (!validDefinition(definition) || location.origin===origin) return setError(true)
        let phase='loading'
        const timer=setTimeout(()=>setError(true),15000)
        function receive(event:MessageEvent) {
            if (event.origin!==origin || event.source!==child.contentWindow) return
            const m=event.data
            if (!m || typeof m!=='object') return
            const count=Object.keys(m).length
            if (phase==='loading' && count===2 && m.type==='player.render' &&
                typeof m.url==='string' && m.url.length<2_000_000 && m.url.startsWith('data:image/jpeg;base64,')) {
                callbacks.current.onRender(m.url)
            }
            if (count===1 && m.type==='player.error') setError(true)
            if (count===1 && m.type==='player.ready' && phase==='loading') {
                clearTimeout(timer)
                phase='ready'
            } else if (count===1 && m.type==='player.start' && phase==='ready') {
                phase='playing'
                callbacks.current.onStart()
            } else if (count===2 && m.type==='player.finish' && phase==='playing' &&
                Number.isInteger(m.score) && m.score>=0 && m.score<=definition.goals.length) {
                phase='finished'
                callbacks.current.onFinish(m.score)
            }
        }
        window.addEventListener('message',receive)
        let live=true
        child.onload=async()=>{
            try{
                const files=!packaged(definition)?undefined:account?
                    (await request(account,'island',{id,hash:definition.pin.manifestHash})).files:
                    await islandFiles(id,definition)
                if(packaged(definition)&&!files)throw Error('Missing island')
                if(live)child.contentWindow?.postMessage({type:'player.open',projectId:id,definition,...(files?{files}:{})},origin)
            }catch{if(live)setError(true)}
        }
        child.src=origin+'/'
        return ()=>{
            live=false
            child.onload=null
            clearTimeout(timer)
            window.removeEventListener('message',receive)
        }
    },[])
    return error ? <p role="alert">Preview unavailable. Check the player origin, Kern, Game SDK and Forma package.</p> :
        <iframe ref={frame} title="Kern preview" sandbox="allow-scripts allow-same-origin"
            referrerPolicy="no-referrer" {...{credentialless:''}}/>
}
