import { useState } from 'react'
import './editor.css'

type Props = {
    initial: string
    onSave: (title: string) => Promise<void>
    onDelete: () => void
}

export function Editor({ initial, onSave, onDelete }: Props) {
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
        <section className="danger-zone" aria-labelledby="danger-heading">
            <h3 id="danger-heading">Danger zone</h3>
            <button type="button" onClick={onDelete}>Delete project</button>
        </section>
        <button type="submit">Save changes</button>
    </form>
}
