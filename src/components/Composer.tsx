import { useEffect, useRef, useState } from 'react'
import type { GameConfig } from '../lib/model'
import './composer.css'
import {Dropdown} from '@hoprift/components/studio'
import {useCodex} from './useCodex'
import {codexHost} from '../lib/codex'

type Reference = { src:string, rgb:number[], screenshot?:boolean }
async function resize(file:File|string):Promise<Reference> {
    const original=typeof file==='string' && file.startsWith('data:image/webp;base64,') ? file : undefined
    if (typeof file==='string') {
        const [header,data] = file.split(',')
        const type = /^data:(image\/(?:png|jpeg|webp));base64$/.exec(header)?.[1]
        if (!type || !data || data.length>14_000_000) throw Error()
        file=new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'reference',{type})
    }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10*1024*1024) throw Error()
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(1,480/Math.max(bitmap.width,bitmap.height))
    canvas.width = Math.max(1,Math.round(bitmap.width*scale))
    canvas.height = Math.max(1,Math.round(bitmap.height*scale))
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    bitmap.close()
    const src = scale===1 && original ? original : canvas.toDataURL('image/webp',.72)
    ctx.drawImage(canvas,0,0,1,1)
    return {src,rgb:Array.from(ctx.getImageData(0,0,1,1).data)}
}

function themeOf(refs:Reference[]):GameConfig['theme']|undefined {
    const [r,g,b] = [0,1,2].map(i => refs.reduce((sum,item)=>sum+item.rgb[i],0))
    return !refs.length || Math.max(r,g,b)-Math.min(r,g,b)<12*refs.length ? undefined :
        b>g && b>r ? 'Ocean' : g>r ? 'Forest' : 'Sunset'
}

const models = [...new Set((String(import.meta.env.VITE_STUDIO_MODELS ?? '')).split(',').map(id=>id.trim()).filter(Boolean))]
export type ComposerOptions = {mode:'ask'|'build',model?:string}
export type ComposerDraft = Partial<ComposerOptions> & {text?:string, images?:string[], screenshot?:string, asset?:string}
type Props = {
    initialText?:string
    compact?:boolean
    onSend:(text:string, images:string[]|undefined, theme:GameConfig['theme']|undefined, options:ComposerOptions)=>Promise<boolean>
    generating?:boolean
    onStop?:()=>void
    draft?:ComposerDraft
}

export function Composer({initialText='',compact=false,onSend,generating,onStop,draft}:Props) {
    const [mode,setMode]=useState<ComposerOptions['mode']>('build')
    const ai=useCodex()
    const model=ai.model
    const input=useRef<HTMLTextAreaElement>(null)
    const [text,setText] = useState(()=>initialText.slice(0,2000))
    const [refs,setRefs] = useState<Reference[]>([])
    const [loading,setLoading] = useState(false)
    const [sending,setSending] = useState(false)
    const busy = loading || sending || generating || ai.pending
    const [error,setError] = useState('')
    const picker = useRef<HTMLInputElement>(null)
    const sequence=useRef(0)
    async function add(files:(File|string)[],replace=false,screenshot=false) {
        const current=++sequence.current
        setLoading(false)
        if (files.length+(replace?0:refs.length)>3) return setError('Choose up to three images.')
        setLoading(true)
        setError('')
        try {
            const next = await Promise.all(files.map(resize))
            if(current===sequence.current) setRefs(old => replace?next:[...old,...next.map(ref=>({...ref,screenshot}))])
        } catch { if(current===sequence.current) setError('Use a PNG, JPEG or WebP up to 10 MB each.') }
        finally { if(current===sequence.current) setLoading(false) }
    }
    useEffect(()=>{
        if (!draft) return
        if (draft.screenshot) void add([draft.screenshot],false,true)
        else if (draft.asset) void add([draft.asset])
        else {
            setText(draft.text ?? '')
            setMode(draft.mode ?? 'build')
            if(draft.model==='codex'&&ai.connected)ai.select('codex')
            setRefs([])
            void add(draft.images ?? [],true)
        }
        input.current?.focus()
    },[draft])
    return <form className={compact ? 'composer compact' : 'composer'} onSubmit={async event => {
        event.preventDefault()
        if (!text.trim() || busy) return
        const theme=themeOf(refs.filter(ref=>!ref.screenshot))
        setSending(true)
        const current=sequence.current
        try {
            const sent=await onSend(text.trim(),refs.length ? refs.map(item=>item.src) : undefined,theme,{mode,model:model||undefined})
            if (sent && current===sequence.current) {
                setText('')
                setRefs([])
                setError('')
            }
        } catch { setError('Could not send. Your draft is still here. Try again.') }
        finally { setSending(false) }
    }}>
        <div className="prompt" onClick={event => {
            if (event.target === event.currentTarget) event.currentTarget.querySelector('textarea')?.focus()
        }} onDragOver={e=>e.preventDefault()} onDrop={e=>{
            e.preventDefault()
            if (!busy && e.dataTransfer.files.length) add(Array.from(e.dataTransfer.files))
        }}>
            {!!refs.length && <div className="references">{refs.map(({src},i)=>
                <button className="prompt-action" key={i} type="button" disabled={busy} aria-label={'Remove image '+(i+1)} onClick={()=>{
                    setRefs(refs.filter((_,index)=>index!==i))
                    setError('')
                }}><img src={src} alt=""/>×</button>)}</div>}
            <textarea ref={input} readOnly={sending || generating} id="idea" aria-label={compact ? 'Message Studio' : 'Describe your game'} value={text}
                rows={compact ? 2 : 3} maxLength={2000} onChange={event => setText(event.target.value)}
                placeholder={mode==='ask'?'Ask about your game without changing it…':compact ? 'Describe a change…' : 'Describe your game… Try “Collect stars in a forest on easy mode.”'}
                onPaste={e=>{
                    if (e.clipboardData.files.length) {
                        e.preventDefault()
                        if(!busy) add(Array.from(e.clipboardData.files))
                    }
                }}
                onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                    }
                }}/>
            {error && <small role="alert">{error}</small>}
            <input ref={picker} hidden disabled={busy} multiple type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
                add(Array.from(e.target.files ?? []))
                e.target.value=''
            }}/>
            <button type="button" className="prompt-action attach" disabled={busy || refs.length===3} aria-label="Add images" title="Add images to suggest a theme from their colors" onClick={()=>picker.current?.click()}>
                <span>＋</span>{!compact && (loading ? 'Loading…' : 'Add context')}
            </button>
            {compact && <Dropdown label="Chat mode" disabled={busy} value={mode}
                title={mode==='ask'?'Ask without changing your project':'Build changes to your game'}
                options={[{value:'build',label:'Build'},{value:'ask',label:'Ask'}]}
                onChange={value=>setMode(value==='ask'?'ask':'build')}/>}
            <Dropdown className="composer-model" label="Model" value={model} disabled={busy}
                title={model || (codexHost||models.length?'Select model':'No AI models configured. Studio uses built-in rules.')}
                onChange={ai.select} options={[{value:'',label:'Local · 0 tokens'},
                    ...(ai.connected?[{value:'codex',label:'Codex'}]:[]),
                    ...(codexHost?[{value:'account',label:ai.connected?'Disconnect Codex':'Connect Codex'}]:[]),
                    ...models.map(id=>({value:id,label:id+' · Requires Sandbox',disabled:true}))]}/>
            {generating && onStop ? <button key="stop" className="prompt-action stop-generation" type="button" title="Stop generation" aria-label="Stop generation" onClick={e=>{e.preventDefault(); onStop()}}>
                <span aria-hidden="true">■</span>{!compact && 'Stop'}
            </button> : <button className="prompt-action" type="submit" disabled={!text.trim() || busy} aria-label={compact ? 'Send' : 'Create game'}>
                {!compact && 'Create game '}<span aria-hidden="true">↑</span>
            </button>}
        </div>
        {ai.dialog}
    </form>
}
