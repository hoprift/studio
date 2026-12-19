import { useState } from 'react'
import type { GameConfig } from '../lib/model'
import './editor.css'

type Props = {
    initial: GameConfig
    onSave: (config: GameConfig) => Promise<boolean>
    onCancel: () => void
}

function Choices<T extends string>({ label, options, value, onChange }: {
    label: string
    options: T[]
    value: T
    onChange: (choice: T) => void
}) {
    return <fieldset>
        <legend>{label}</legend>
        <div className="editor-options">
            {options.map(option => <label key={option}>
                <input type="radio" name={label} value={option} checked={value === option}
                    onChange={() => onChange(option)} />
                <span>
                    {label === 'Theme' && <i aria-hidden="true" data-theme={option} />}
                    {option === 'collect' && <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="m12 2 3 6.5 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1Z" />
                    </svg>}
                    {option === 'dodge' && <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M14 2 4 14h7l-1 8 10-12h-7Z" />
                    </svg>}
                    {option[0].toUpperCase() + option.slice(1)}
                </span>
            </label>)}
        </div>
    </fieldset>
}

export function Editor({ initial, onSave, onCancel }: Props) {
    const [config, setConfig] = useState(initial)
    const { title, mode, difficulty, theme } = config

    return <form className="game-editor" onSubmit={async event => {
        event.preventDefault()
        if (title.trim() && await onSave({ title: title.trim(), mode, difficulty, theme, definition:config.definition })) onCancel()
    }}>
            <div className="editor-settings">
                <label>Game title
                    <input type="text" required maxLength={48} pattern=".*\S.*"
                        title="Enter a game title." placeholder="Name your game"
                        value={title} onChange={event => setConfig({ ...config, title: event.target.value })} />
                </label>
                {config.definition ? <Choices label="Duration (seconds)" value={String(config.definition.seconds)} options={['60','90']}
                    onChange={seconds=>setConfig({...config,definition:{...config.definition!,seconds:Number(seconds)}})}/> : <>
                <Choices<GameConfig['mode']> label="Game mode" value={mode} options={['collect', 'dodge']}
                    onChange={mode => setConfig({ ...config, mode })} />
                <Choices<GameConfig['difficulty']> label="Difficulty" value={difficulty} options={['Easy', 'Normal', 'Hard']}
                    onChange={difficulty => setConfig({ ...config, difficulty })} />
                <Choices<GameConfig['theme']> label="Theme" value={theme} options={['Sunset', 'Ocean', 'Forest']}
                    onChange={theme => setConfig({ ...config, theme })} /></> }
            </div>
            <div className="editor-actions">
                <button type="button" onClick={onCancel}>Cancel</button>
                <button type="submit">Save changes</button>
            </div>
    </form>
}
