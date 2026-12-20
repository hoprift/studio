import { useState } from 'react'
import './editor.css'

type Props = {
    link?: string
    initial: string
    onSave: (title: string) => Promise<void>
    onDelete: () => void
}

export function Editor({ link, initial, onSave, onDelete }: Props) {
    const [status,setStatus]=useState('')
    const [title, setTitle] = useState(initial)

    return <form className="game-editor" onSubmit={event => {
        event.preventDefault()
        if (title.trim()) void onSave(title.trim())
    }}>
        <label>Project name
            <input type="text" required maxLength={48} pattern=".*\S.*"
                title="Enter a project name." placeholder="Name your project"
                value={title} onChange={event => setTitle(event.target.value)} />
        </label>
        {link && <section>
            <h3>Share a copy</h3>
            <p>Anyone with this link can copy the saved game settings. Your chats, scores and future changes stay private.</p>
            <button type="button" className="action" onClick={async()=>{
                try { await navigator.clipboard.writeText(link); setStatus('Link copied') }
                catch { setStatus('Select and copy the link below.') }
            }}>Copy game link</button>
            <span role="status"> {status}</span>
            {status && status!=='Link copied' && <input aria-label="Game link" readOnly value={link} onFocus={e=>e.target.select()}/>}
        </section>}
        <section className="danger-zone" aria-labelledby="danger-heading">
            <h3 id="danger-heading">Danger zone</h3>
            <button type="button" onClick={onDelete}>Delete project</button>
        </section>
        <button type="submit">Save changes</button>
    </form>
}
