import { useRef } from 'react'
import { revise, versionLimit, versionsOf, type Project } from './model'
import './history.css'

const format = new Intl.DateTimeFormat('en', {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})

export function History({project,onChange}:{project:Project,onChange:(next:Project)=>boolean}) {
    const versions = versionsOf(project)
    const list = useRef<HTMLOListElement>(null)
    return <section className="version-history" aria-label="Version history">
        <p>Keep the last {versionLimit} versions in this browser. Restoring creates a new version and keeps your chat and scores.</p>
        <ol ref={list} aria-label="Saved versions" tabIndex={0}>
            {versions.map(({number,label,saved,config},index) => {
                const same = config.title === project.title && config.theme === project.theme &&
                    config.mode === project.mode && config.difficulty === project.difficulty
                return <li key={number} aria-current={index === 0 ? 'true' : undefined}>
                    <div className="version-meta">
                        <b>v{number}</b>
                        <span>{format.format(saved)}</span>
                        {!index ? <strong>Current</strong> : same ? <span>Identical</span> :
                            <button type="button" aria-label={'Restore version ' + number} onClick={() => {
                                if (onChange(revise(project,config,'Restored from v' + number)) && list.current) {
                                    list.current.scrollTop = 0
                                    list.current.focus({preventScroll:true})
                                }
                            }}>Restore</button>}
                    </div>
                    <h3>{config.title}</h3>
                    <div>{config.theme} · {config.mode} · {config.difficulty}</div>
                    <small>{label}</small>
                </li>
            })}
        </ol>
        <span className="version-announcement" role="status">Current version {versions[0].number}</span>
    </section>
}
