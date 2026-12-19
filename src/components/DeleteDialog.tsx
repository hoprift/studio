import { useId, useLayoutEffect, useRef } from 'react'
import './delete-dialog.css'

type Props = {
    kind: 'project' | 'chat'
    name: string
    onConfirm: () => void
    onCancel: () => void
}

export function DeleteDialog({kind,name,onConfirm,onCancel}:Props) {
    const dialog = useRef<HTMLDialogElement>(null)
    const id = useId()
    useLayoutEffect(()=>{
        const el = dialog.current!
        el.showModal()
        return ()=>el.close()
    },[])

    return <dialog ref={dialog} className="delete-dialog" aria-labelledby={id} aria-describedby={id+'-description'}
        onCancel={onCancel} onClick={event=>{if(event.target===event.currentTarget) onCancel()}}>
        <div>
            <h2 id={id}>
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18M9 6V3h6v3m-10 0 1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7"/>
                </svg>
                Delete {kind}?
            </h2>
            <p id={id+'-description'}>
                You’ll permanently delete <strong>“{name}”</strong>{kind==='project' && ' and all its chats and history'}. This can’t be undone.
            </p>
            <footer>
                <button autoFocus onClick={onCancel}>Cancel</button>
                <button onClick={onConfirm}>Delete</button>
            </footer>
        </div>
    </dialog>
}
