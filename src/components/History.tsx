import {isIsland,isWorld} from '../../player/definition'
import type { Store } from '../lib/store'
import { useRef,useState,useEffect } from 'react'
import { revise, versionLimit, versionsOf, type Project,type Version } from '../lib/model'
import './history.css'

const format = new Intl.DateTimeFormat('en', {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})

export function History({store,project,onChange}:{store:Store,project:Project,onChange:(next:Project,restore?:number)=>Promise<boolean>}) {
    const [remote,setRemote]=useState<Version[]>([])
    const [error,setError]=useState('')
    useEffect(()=>{
        let live=true
        if(store.remote) store.versions(project).then(list=>{
            if(live) setRemote(list)
        },e=>{if(live) setError(e.message)})
        return ()=>{live=false}
    },[store,project])
    const versions=store.remote ? remote : versionsOf(project)
    const list = useRef<HTMLOListElement>(null)
    if(error) return <p role="alert">{error}</p>
    if(!versions.length || (store.remote && versions[0].number!==project.version))
        return <p>{versions.length && versions[0].number>project.version! ? 'Project changed. Reload Studio.' : 'Loading versions…'}</p>
    return <section className="version-history" aria-label="Version history">
        <p>{store.remote?'Account history.':`Keep the last ${versionLimit} versions in this browser.`} Restoring creates a new version and keeps your chat and scores.</p>
        <ol ref={list} aria-label="Saved versions" tabIndex={0}>
            {versions.map(({number,label,saved,config},index) => {
                const same = config.title === project.title && config.theme === project.theme &&
                    config.mode === project.mode && config.difficulty === project.difficulty && config.definition?.seconds===project.definition?.seconds && config.definition?.pin.manifestHash===project.definition?.pin.manifestHash
                return <li key={number} aria-current={index === 0 ? 'true' : undefined}>
                    <div className="version-meta">
                        <b>v{number}</b>
                        <span>{format.format(saved)}</span>
                        {!index ? <strong>Current</strong> : same ? <span>Identical</span> :
                            <button type="button" aria-label={'Restore version ' + number} onClick={async () => {
                                if (await onChange(revise(project,config,'Restored from v' + number),number) && list.current) {
                                    list.current.scrollTop = 0
                                    list.current.focus({preventScroll:true})
                                }
                            }}>Restore</button>}
                    </div>
                    <h3>{config.title}</h3>
                    <div>{isWorld(config.definition)?config.definition.layout.name+' · World r'+config.definition.pin.world.revision:isIsland(config.definition)?`Marea r${config.definition.pin.world.revision} · ${config.definition.seconds}s`:config.definition ? `Switchback · ${config.definition.seconds}s` : `${config.theme} · ${config.mode} · ${config.difficulty}`}</div>
                    <small>{label}</small>
                </li>
            })}
        </ol>
        <span className="version-announcement" role="status">Current version {versions[0].number}</span>
    </section>
}
