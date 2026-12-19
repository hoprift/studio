import { projectPlayers, type GameConfig, type PlayerMode } from './model'

const titles = {
    Sunset: { collect:'Sunset Stars', dodge:'Twilight Dash' },
    Ocean: { collect:'Starfish Cove', dodge:'Riptide Rush' },
    Forest: { collect:'Woodland Stars', dodge:'Forest Run' },
}

// Keep names like “Hard Rain” separate from gameplay instructions.
function splitTitle(text:string) {
    const cue = /\b(?:rename|name|call|title|nenne?|benenne?|called|named|namens|heißt|heissen|heißen|titel)(?: (?:it|this game|this|the game|das spiel|es))?(?: (?:to|in|um in))?\b/i
    const match = cue.exec(text)
    if (!match) return {instructions:text}
    const rest = text.slice(match.index + match[0].length).replace(/^[\s:]+/, '')
    const quoted = /^["“„'«](.+?)["”“'»]/.exec(rest)
    const raw = quoted?.[1] ?? rest.split(/[,;]|\s+(?:and|und)\s+/i)[0].replace(/(?: um)?[.!?]*$/i,'')
    const title = raw.trim().slice(0,48).trim()
    const instructions = text.slice(0,match.index) + ' ' + rest.slice(quoted?.[0].length ?? raw.length)
    return {instructions, title}
}

function preferences(prompt:string, reference?:GameConfig["theme"]):Partial<GameConfig> {
    const {instructions,title} = splitTitle(prompt.trim().replace(/\s+/g,' '))
    const text = instructions.toLowerCase()
    const theme = /\b(?:ocean|sea|ozean|meer|wasser|water|underwater|unterwasser|beach|strand|insel|island)\w*/.test(text) ? 'Ocean'
        : /\b(?:wald|wälder|forest|woods|woodland|jungle|dschungel)\w*/.test(text) ? 'Forest'
        : /\b(?:sunset|dusk|sonnenuntergang|abendrot)\b/.test(text) ? 'Sunset' : reference
    const mode = /\b(?:dodg|avoid|ausweich|weich|hindernis|spike|obstacle)\w*/.test(text) ? 'dodge'
        : /\b(?:collect|catch|sammel|samml|einsamm|fang|fäng|pick up)\w*/.test(text) ? 'collect' : undefined
    const difficulty = /\b(?:hard(?:er|est)?|difficult|challenging|schwer\w*|schwierig(?!keit)\w*|schnell\w*|fast(?:er|est)?)\b/.test(text) ? 'Hard'
        : /\b(?:easy|easier|simple|leicht|einfach|slow|langsam)\w*/.test(text) ? 'Easy'
        : /\b(?:normal|mittel|medium|standard)\w*/.test(text) ? 'Normal' : undefined
    return {theme,mode,difficulty,title}
}

export function applyPrompt(prompt:string, previous?:GameConfig, reference?:GameConfig["theme"], context='', playerMode?:PlayerMode) {
    const requested=preferences(prompt,reference)
    const defaults=preferences(context)
    const theme=requested.theme ?? defaults.theme
    const difficulty=requested.difficulty ?? defaults.difficulty
    const mode=requested.mode ?? defaults.mode
    const title=requested.title
    const config:GameConfig = {
        ...projectPlayers(previous ? previous.playerMode : playerMode),
        theme:theme ?? previous?.theme ?? 'Sunset',
        mode:mode ?? previous?.mode ?? 'collect',
        difficulty:difficulty ?? previous?.difficulty ?? 'Normal',
        title:title || previous?.title || titles[theme ?? 'Sunset'][mode ?? 'collect'],
    }
    const summary = [config.theme,config.mode,config.difficulty].join(' · ')
    let reply = 'Preview ready · ' + summary
    if (!theme && !mode && !difficulty && !title) {
        reply = previous
            ? 'No changes. Try “make it easier”, “dodge spikes”, “switch to Forest” or “rename it Orbit”.'
            : 'I started with the default settings. ' + summary
    } else if (previous && config.theme === previous.theme && config.mode === previous.mode &&
        config.difficulty === previous.difficulty) {
        reply = config.title === previous.title ? 'Already set · ' + summary : 'Renamed to “' + config.title + '”.'
    }
    return {config,turn:{prompt,reply}}
}
