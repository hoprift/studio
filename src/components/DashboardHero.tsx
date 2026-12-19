import './dashboard-hero.css'

import {modeLabel,type PlayerMode} from '../lib/model'

type Props={value?:PlayerMode,disabled:boolean,onSelect:(mode:PlayerMode)=>void}

export function DashboardHero({value,disabled,onSelect}:Props) {
    return <>
    <div className="dashboard-hero">
        <div className="hop-orbit" aria-hidden="true">
            <svg viewBox="0 0 240 180" fill="none">
                <ellipse cx="120" cy="106" rx="118" ry="31" transform="rotate(-21 120 106)" stroke="#c79fff" strokeWidth="1.5"/>
                <ellipse cx="120" cy="105" rx="124" ry="38" transform="rotate(-21 120 105)" stroke="#c79fff" strokeDasharray="2 7"/>
                <path fill="#ffdc39" d="M37 50Q39 65 51 66Q39 68 37 83Q35 68 23 66Q35 65 37 50"/>
                <path fill="white" d="M204 108Q205 118 214 119Q205 120 204 130Q203 120 194 119Q203 118 204 108"/>
                <circle cx="221" cy="54" r="5" fill="#ffdc39"/>
                <circle cx="29" cy="154" r="4" fill="#bd92ff"/>
            </svg>
            <img src="/hop-player.webp" alt=""/>
        </div>
        <h1>Build a new <span>game</span></h1>
    </div>
    <div className="player-mode" role="group" aria-label="Player mode">
        {(['singleplayer','multiplayer'] as const).map(mode=>
            <button type="button" key={mode} disabled={disabled} aria-pressed={value===mode}
                onClick={()=>onSelect(mode)}>{modeLabel(mode)}</button>)}
    </div>
    <p className="note">{value==='multiplayer'
        ? 'Solo preview only. Online play is unavailable.'
        : value ? 'One player. This choice is fixed after creation.' : 'Choose a player mode to start. This choice is fixed after creation.'}</p>
    </>
}
