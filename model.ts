export type GameConfig = {
    title: string
    mode: 'collect' | 'dodge'
    difficulty: 'Easy' | 'Normal' | 'Hard'
    theme: 'Sunset' | 'Ocean' | 'Forest'
}
type Version = { number:number, saved:number, label:string, config:GameConfig }
export type Turn = { prompt:string, reply:string, images?:string[] }
export type Thread = { id:string, turns:Turn[] }
export type Project = GameConfig & {
    versions?: Version[]
    chat?: Turn[]
    threads?: Thread[]
    id: string
    updated: number
    runs: number
    best: number
}
export type Profile = {code:string, name:string, credits:number, plan:string}

export const versionLimit = 20

// Keep snapshots small even when a caller passes a whole Project as a config.
function snapshot({title,mode,difficulty,theme}:GameConfig):GameConfig {
    return {title,mode,difficulty,theme}
}

export function versionsOf(project:Project):Version[] {
    return project.versions?.length ? project.versions : [
        {number:1, saved:project.updated, label:'Initial game', config:snapshot(project)}
    ]
}

export function revise(project:Project, config:GameConfig, label:string):Project {
    const next = snapshot(config)
    if (next.title === project.title && next.mode === project.mode &&
        next.difficulty === project.difficulty && next.theme === project.theme) return project
    const history = versionsOf(project)
    const updated = Date.now()
    const version = {number:history[0].number + 1, saved:updated, label:label.slice(0,120), config:next}
    return {...project,...next,updated,versions:[version,...history].slice(0,versionLimit)}
}

export function readProjects(key:string):Project[] {
    return parseProjects(localStorage.getItem(key) ?? '[]')
}

function validConfig(config:GameConfig) {
    return config && typeof config.title === 'string' && ['collect','dodge'].includes(config.mode) &&
        ['Easy','Normal','Hard'].includes(config.difficulty) && ['Sunset','Ocean','Forest'].includes(config.theme)
}

function validChat(chat:Turn[]) {
    return Array.isArray(chat) && chat.every(turn => typeof turn?.prompt === 'string' &&
        typeof turn.reply === 'string' && (turn.images === undefined || (Array.isArray(turn.images) &&
        turn.images.every(src => typeof src === 'string' && src.startsWith('data:image/')))))
}

export function parseProjects(raw:string):Project[] {
    const list = JSON.parse(raw)
    if (!Array.isArray(list) || !list.every(p => validConfig(p) &&
        typeof p.id === 'string' && Number.isFinite(p.updated) && Number.isFinite(p.runs) &&
        Number.isFinite(p.best) &&
        (p.chat === undefined || validChat(p.chat)) &&
        (p.threads === undefined || (Array.isArray(p.threads) && p.threads.every((thread:Thread) =>
            typeof thread?.id === 'string' && validChat(thread.turns)))) &&
        (p.versions === undefined || (Array.isArray(p.versions) && p.versions.every((v:Version) =>
            Number.isSafeInteger(v?.number) && Number.isFinite(v.saved) &&
            typeof v.label === 'string' && validConfig(v.config))))))
        throw Error()
    return list
}
