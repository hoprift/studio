import {useId, useLayoutEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'
import './dropdown.css'

type Option = {value:string, label:string, disabled?:boolean}

export function Dropdown({label,value,options,onChange,title,disabled,className=''}:{
    label:string, value:string, options:Option[], onChange:(value:string)=>void,
    title?:string, disabled?:boolean, className?:string
}) {
    const [open,setOpen]=useState(false)
    const trigger=useRef<HTMLButtonElement>(null)
    const menu=useRef<HTMLDivElement>(null)
    const id=useId()
    function close(){
        setOpen(false)
        trigger.current?.focus()
    }
    useLayoutEffect(()=>{
        if(!open || disabled) return
        const button=trigger.current!
        const list=menu.current!
        function position(){
            const rect=button.getBoundingClientRect()
            const below=innerHeight-rect.bottom
            list.style.minWidth=rect.width+'px'
            list.style.maxHeight=Math.max(0,Math.max(rect.top,below)-16)+'px'
            list.style.left=Math.max(8,Math.min(rect.left,innerWidth-list.offsetWidth-8))+'px'
            list.style.top=(below<list.offsetHeight+12 && below<rect.top
                ? rect.top-list.offsetHeight-6 : rect.bottom+6)+'px'
        }
        function dismiss(event:Event){
            const target=event.target as Node
            if(!list.contains(target) && !button.contains(target)) setOpen(false)
        }
        position()
        list.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus({preventScroll:true})
        window.addEventListener('resize',position)
        window.addEventListener('scroll',position,true)
        document.addEventListener('pointerdown',dismiss)
        document.addEventListener('focusin',dismiss)
        return ()=>{
            window.removeEventListener('resize',position)
            window.removeEventListener('scroll',position,true)
            document.removeEventListener('pointerdown',dismiss)
            document.removeEventListener('focusin',dismiss)
        }
    },[open,disabled])
    return <>
        <button ref={trigger} type="button" className={'dropdown-trigger '+className} title={title}
            aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open?id:undefined}
            disabled={disabled} onClick={()=>setOpen(!open)} onKeyDown={event=>{
                if(event.key==='ArrowDown'||event.key==='ArrowUp'){
                    event.preventDefault()
                    setOpen(true)
                }
            }}>
            <span>{options.find(item=>item.value===value)?.label}</span>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
                <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
        </button>
        {open && !disabled && createPortal(<div ref={menu} id={id} role="menu" aria-label={label} className="dropdown-menu"
            onKeyDown={event=>{
                if(event.key==='Tab') return close()
                if(event.key==='Escape'){ event.preventDefault(); close(); return }
                const items=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'))
                const index=items.indexOf(document.activeElement as HTMLButtonElement)
                const next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:items.length-1}[event.key]
                if(next===undefined) return
                event.preventDefault()
                items[(next+items.length)%items.length].focus()
            }}>
            {options.map(item=><button type="button" key={item.value} role="menuitemradio" tabIndex={-1}
                aria-checked={item.value===value} disabled={item.disabled}
                onClick={()=>{onChange(item.value); close()}}>{item.label}</button>)}
        </div>,document.body)}
    </>
}
