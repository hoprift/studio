import { validDefinition, type Definition } from '../../player/definition.ts'
export type PlayerMode = 'singleplayer' | 'multiplayer'
export const modeLabel = (mode?:PlayerMode)=>mode==='multiplayer'?'Multiplayer':'Singleplayer'
// A multiplayer project has no approved room capacity in Studio.
export function projectPlayers(playerMode:PlayerMode='singleplayer') {
    return playerMode==='singleplayer' ? {playerMode,maxPlayers:1 as const} : {playerMode}
}

export type GameConfig = {
    codexSource?:string
    maxPlayers?:1
    playerMode?:PlayerMode
    definition?:Definition
    title: string
    mode: 'collect' | 'dodge'
    difficulty: 'Easy' | 'Normal' | 'Hard'
    theme: 'Sunset' | 'Ocean' | 'Forest'
}
export type Version = { number:number, saved:number, label:string, config:GameConfig }
export type Turn = { prompt:string, reply:string, images?:string[], mode?:'ask'|'build', model?:string, theme?:GameConfig['theme'], tokens?:number }
export type ChatOptions = {name?:string, pinned?:boolean, icon?:string, color?:string}
export type Thread = ChatOptions & { id:string, turns:Turn[] }
export type Project = GameConfig & {
    worldHead?:number
    version?:number
    versions?: Version[]
    chat?: Turn[]
    mainChat?: ChatOptions
    threads?: Thread[]
    id: string
    updated: number
    runs: number
    best: number
}
export type Profile = {code:string, name:string, credits:number, plan:string, studioApi?:1}

export const versionLimit = 20

// Keep snapshots small even when a caller passes a whole Project as a config.
function snapshot({title,mode,difficulty,theme,definition,playerMode,codexSource}:GameConfig):GameConfig {
    if (definition!==undefined && !validDefinition(definition)) throw Error('Invalid game definition')
    return {...projectPlayers(playerMode),title,mode,difficulty,theme,codexSource,...(definition && {definition})}
}

export function versionsOf(project:Project):Version[] {
    return project.versions?.length ? project.versions : [
        {number:project.version ?? 1, saved:project.updated, label:project.version ? 'Saved project' : 'Initial game', config:snapshot(project)}
    ]
}

export function revise(project:Project, config:GameConfig, label:string):Project {
    const next = snapshot({...config,playerMode:project.playerMode})
    if (!!next.definition!==!!project.definition) throw Error('Cannot change game type')
    if (next.codexSource===project.codexSource && next.title === project.title && next.mode === project.mode &&
        next.difficulty === project.difficulty && next.theme === project.theme && next.definition?.seconds===project.definition?.seconds && next.definition?.pin.manifestHash===project.definition?.pin.manifestHash) return project
    const history = versionsOf(project)
    const updated = Date.now()
    const version = {number:history[0].number + 1, saved:updated, label:label.slice(0,120), config:next}
    return {...project,...next,updated,versions:[version,...history].slice(0,versionLimit)}
}

export function readProjects(key:string):Project[] {
    return parseProjects(localStorage.getItem(key) ?? '[]')
}

function validConfig(config:GameConfig) {
    if(config?.codexSource!==undefined && (config.definition || typeof config.codexSource!=='string' || !config.codexSource.length || config.codexSource.length>48000))return false
    return config && (config.playerMode===undefined || config.playerMode==='singleplayer' || config.playerMode==='multiplayer') && (config.definition===undefined || validDefinition(config.definition)) && typeof config.title === 'string' && ['collect','dodge'].includes(config.mode) &&
        ['Easy','Normal','Hard'].includes(config.difficulty) && ['Sunset','Ocean','Forest'].includes(config.theme)
}

function validChat(chat:Turn[]) {
    return Array.isArray(chat) && chat.every(turn => typeof turn?.prompt === 'string' &&
        typeof turn.reply === 'string' && (turn.images === undefined || (Array.isArray(turn.images) &&
        turn.images.every(src => typeof src === 'string' && src.startsWith('data:image/')))))
}

function validOptions(value:ChatOptions) {
    return !!value && typeof value==='object' &&
        (value.pinned===undefined || typeof value.pinned==='boolean') &&
        [value.name,value.icon,value.color].every(v=>v===undefined || typeof v==='string')
}

export function parseProjects(raw:string):Project[] {
    const list = JSON.parse(raw)
    if (!Array.isArray(list) || !list.every(p => validConfig(p) &&
        (p.version===undefined || (Number.isSafeInteger(p.version) && p.version>0)) && typeof p.id === 'string' && !!p.id.trim() && Number.isFinite(p.updated) && Number.isFinite(p.runs) &&
        Number.isFinite(p.best) &&
        (p.chat === undefined || validChat(p.chat)) &&
        (p.mainChat === undefined || validOptions(p.mainChat)) &&
        (p.threads === undefined || (Array.isArray(p.threads) && p.threads.every((thread:Thread) =>
            typeof thread?.id === 'string' && validOptions(thread) && validChat(thread.turns)))) &&
        (p.versions === undefined || (Array.isArray(p.versions) && p.versions.every((v:Version) =>
            Number.isSafeInteger(v?.number) && Number.isFinite(v.saved) &&
            typeof v.label === 'string' && validConfig(v.config) && !!p.definition===!!v.config.definition)))))
        throw Error('Invalid Studio project or definition')
    for (const project of list) {
        delete project.maxPlayers
        Object.assign(project,projectPlayers(project.playerMode))
        for (const {config} of project.versions ?? []) {
            delete config.maxPlayers
            Object.assign(config,projectPlayers(config.playerMode ?? project.playerMode))
            if (config.playerMode!==project.playerMode) throw Error('Project player mode cannot change')
        }
    }
    return list
}
