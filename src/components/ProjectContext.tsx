import {useState} from 'react'
import type {Project} from '../lib/model'
import type {Store} from '../lib/store'
import {contextFor,saveContext} from '../lib/studioData'

export function ProjectContext({store,project}:{store:Store,project:Project}) {
    const [text,setText]=useState(()=>contextFor(store,project))
    const [message,setMessage]=useState('')
    return <form className="instructions" onSubmit={event=>{
        event.preventDefault()
        try {
            saveContext(store,project,text.trim())
            setMessage('Context saved')
        } catch {setMessage('Could not save. Check browser storage.')}
    }}>
        <div className="instructions-body">
            <label htmlFor="instructions">Project instructions</label>
            <p>Shared by all chats in this project on this browser.</p>
            <textarea id="instructions" maxLength={4000} rows={9} value={text}
                placeholder="Describe the style, rules and goals of your game…"
                onChange={e=>{setText(e.target.value); setMessage('')}}/>
            <small>{text.length.toLocaleString()} / 4,000</small>
            <p>{project.definition?'Local courses use fixed rules. Ask about your instructions in chat.':'Local builds use theme, difficulty and game mode as defaults. A specific prompt takes priority. Try “Forest, Easy, Collect”.'} Other instructions require a connected model.</p>
        </div>
        <div className="instructions-actions">
            <span role="status">{message}</span>
            <button type="submit">Save context</button>
        </div>
    </form>
}
