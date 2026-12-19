import { useRef, useState } from 'react'
import type { GameConfig } from './model'

type Reference = { src:string, rgb:number[] }
async function resize(file:File):Promise<Reference> {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10*1024*1024) throw Error()
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(1,480/Math.max(bitmap.width,bitmap.height))
    canvas.width = Math.max(1,Math.round(bitmap.width*scale))
    canvas.height = Math.max(1,Math.round(bitmap.height*scale))
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    bitmap.close()
    const src = canvas.toDataURL('image/webp',.72)
    ctx.drawImage(canvas,0,0,1,1)
    return {src,rgb:Array.from(ctx.getImageData(0,0,1,1).data)}
}

export type Send = (text:string, images?:string[], theme?:GameConfig['theme'])=>Promise<boolean>

export function Composer({compact=false,onSend}:{compact?:boolean,onSend:Send}) {
    const [text,setText] = useState('')
    const [refs,setRefs] = useState<Reference[]>([])
    const [busy,setBusy] = useState(false)
    const [error,setError] = useState('')
    const picker = useRef<HTMLInputElement>(null)
    async function add(files:File[]) {
        if (busy) return
        if (files.length+refs.length>3) return setError('Choose up to three images.')
        setBusy(true)
        setError('')
        try {
            const next = await Promise.all(files.map(resize))
            setRefs(old => [...old,...next])
        } catch { setError('Use a PNG, JPEG or WebP up to 10 MB each.') }
        finally { setBusy(false) }
    }
    return <form className={compact ? 'composer compact' : 'composer'} onSubmit={async event => {
        event.preventDefault()
        if (!text.trim() || busy) return
        const [r,g,b] = [0,1,2].map(i => refs.reduce((sum,item)=>sum+item.rgb[i],0))
        const theme = !refs.length || Math.max(r,g,b)-Math.min(r,g,b)<12*refs.length ? undefined :
            b>g && b>r ? 'Ocean' : g>r ? 'Forest' : 'Sunset'
        if (await onSend(text.trim(),refs.length ? refs.map(item=>item.src) : undefined,theme)) {
            setText('')
            setRefs([])
            setError('')
        }
    }}>
        <div className="prompt" onClick={event => {
            if (event.target === event.currentTarget) event.currentTarget.querySelector('textarea')?.focus()
        }} onDragOver={e=>e.preventDefault()} onDrop={e=>{
            e.preventDefault()
            if (e.dataTransfer.files.length) add(Array.from(e.dataTransfer.files))
        }}>
            {!!refs.length && <div className="references">{refs.map(({src},i)=>
                <button key={i} type="button" aria-label={'Remove image '+(i+1)} onClick={()=>{
                    setRefs(refs.filter((_,index)=>index!==i))
                    setError('')
                }}><img src={src} alt=""/>×</button>)}</div>}
            <textarea id="idea" aria-label={compact ? 'Message Studio' : 'Describe your game'} value={text}
                rows={compact ? 2 : 3} maxLength={2000} onChange={event => setText(event.target.value)}
                placeholder={compact ? 'Describe a change…' : 'Describe your game… Try “Collect stars in a forest on easy mode.”'}
                onPaste={e=>{
                    if (e.clipboardData.files.length) {
                        e.preventDefault()
                        add(Array.from(e.clipboardData.files))
                    }
                }}
                onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                    }
                }}/>
            {error && <small role="alert">{error}</small>}
            <input ref={picker} hidden multiple type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
                add(Array.from(e.target.files ?? []))
                e.target.value=''
            }}/>
            <button type="button" className="attach" disabled={busy || refs.length===3} aria-label="Add images" title="Add images to suggest a theme from their colors" onClick={()=>picker.current?.click()}>
                <span>＋</span>{!compact && (busy ? 'Loading…' : 'Add context')}
            </button>
            <button type="submit" disabled={!text.trim() || busy} aria-label={compact ? 'Send' : 'Create game'}>
                {!compact && 'Create game '}<span aria-hidden="true">↑</span>
            </button>
        </div>
    </form>
}
