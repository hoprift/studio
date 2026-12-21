import {useEffect,useRef,useState} from 'react'
import {codex,codexHost} from '../lib/codex'

export function useCodex(){
    const [connected,setConnected]=useState(false)
    const [model,select]=useState('')
    const [pending,setPending]=useState(codexHost)
    const [device,setDevice]=useState<{url:string,code:string}>()
    const [error,setError]=useState('')
    const dialog=useRef<HTMLDialogElement>(null)
    function sync(value:boolean){
        setConnected(value)
        select(value?'codex':'')
        if(value){setDevice(undefined);dialog.current?.close()}
    }
    useEffect(()=>{
        if(!codexHost)return
        let live=true
        codex('status').then(r=>{if(live)sync(!!r.connected)})
            .catch(()=>{if(live)setError('Could not check Codex. Reconnect in the model menu.')})
            .finally(()=>{if(live)setPending(false)})
        return ()=>{live=false}
    },[])
    useEffect(()=>{
        if(!device)return
        let live=true
        const timer=setInterval(async()=>{
            try{
                const r=await codex('status')
                if(!live)return
                if(r.connected)sync(true)
                else if(r.failed){setError('Login expired. Try again.');setDevice(undefined)}
            }catch{if(live){setError('Could not verify the connection.');setDevice(undefined)}}
        },4000)
        return ()=>{live=false;clearInterval(timer)}
    },[device])
    async function change(){
        setError('')
        setPending(true)
        try{
            const r=await codex(connected?'logout':'login')
            if(r.userCode&&r.verificationUrl)setDevice({url:r.verificationUrl,code:r.userCode})
            else {sync(!!r.connected);dialog.current?.close()}
        }catch{setError('Could not update your Codex connection. Try again.')}
        finally{setPending(false)}
    }
    return {model,pending,connected,select:(id:string)=>{
        if(id==='account'){setError('');dialog.current?.showModal()}
        else select(id)
    },dialog:codexHost&&<dialog className="codex-account" ref={dialog} onClose={()=>setDevice(undefined)}>
        <h2>{connected?'Disconnect Codex?':'Connect Codex'}</h2>
        <p>Studio uses your ChatGPT Codex allowance for chat and game builds. Your sign-in is stored on the Hoprift server until you disconnect.</p>
        {device?<><p>Enter this private code in ChatGPT. Never share it.</p><strong>{device.code}</strong>
            <a href={device.url} target="_blank" rel="noopener noreferrer">Open ChatGPT ↗</a><p>Waiting for confirmation…</p></>:
            <button type="button" disabled={pending} onClick={change}>{connected?'Disconnect':'Sign in with ChatGPT'}</button>}
        <button type="button" disabled={pending} onClick={()=>dialog.current?.close()}>Close</button>
        {error&&<p role="alert">{error}</p>}
    </dialog>}
}
