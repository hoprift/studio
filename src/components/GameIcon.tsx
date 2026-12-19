import { useId } from 'react'
import type { GameConfig } from '../lib/model'

const shells = {
    Forest: ['#baffdf', '#3cf4af', '#09b697', '#075c60'],
    Ocean: ['#c4faff', '#54cfff', '#5379ff', '#303474'],
    Sunset: ['#ffe2ac', '#ff9779', '#fb5487', '#892e62'],
}

type Props = Partial<Pick<GameConfig, 'theme' | 'mode'>> & { className?: string }

export function GameIcon({theme='Forest',mode,className=''}:Props) {
    const id=useId()
    const [light,mid,shade,edge]=shells[theme]
    return <svg className={('game-icon '+className).trim()} width="32" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
            <linearGradient id={id+'-shell'} x2=".45" y2="1">
                <stop stopColor={light}/>
                <stop offset=".43" stopColor={mid}/>
                <stop offset="1" stopColor={shade}/>
            </linearGradient>
            <linearGradient id={id+'-glass'} x2=".7" y2="1">
                <stop stopColor="#515275"/>
                <stop offset=".6" stopColor="#201e36"/>
                <stop offset="1" stopColor="#100e25"/>
            </linearGradient>
        </defs>
        <g transform="rotate(-12 32 32)">
            <rect x="9" y="8" width="43" height="52" rx="10" fill={edge}/>
            <rect x="10" y="6" width="43" height="52" rx="10" fill={shade}/>
            <rect x="13" y="4" width="42" height="51" rx="9" fill={`url(#${id}-shell)`}/>
            <path d="M15 19v-6a7 7 0 0 1 7-7h21" stroke="white" opacity=".8" strokeWidth="2" fill="none" strokeLinecap="round"/>
            <rect x="17" y="10" width="34" height="26" rx="6" fill={light}/>
            <rect x="17" y="9" width="34" height="25" rx="6" fill={`url(#${id}-glass)`} stroke="#19162a" strokeWidth="2"/>
            <path d="M20 22v-6q0-4 4-4h13Z" fill="white" opacity=".15"/>
            {mode==='dodge'
                ? <path fill="#ffe047" d="M35 12h7l-6 8h5L28 32l4-9h-5Z"/>
                : mode==='collect'
                    ? <path fill="#ffe047" stroke="#fff299" strokeLinejoin="round" d="m34 13 3 6 6 1-4.5 4.5 1 6-5.5-3-5.5 3 1-6L25 20l6-1Z"/>
                    : <path fill={light} d="M27 21c-6-10 2-12 5-2h4c3-10 11-8 5 2 6 10-20 10-14 0"/>}
            {!mode && <path stroke="#18162d" strokeWidth="2.5" strokeLinecap="round" d="M31 23v2m6-2v2"/>}
            <path d="M25 40v9m-4.5-4.5h9" stroke={edge} strokeWidth="6" strokeLinecap="round"/>
            <path d="M25 39v9m-4.5-4.5h9" stroke="#25213b" strokeWidth="5" strokeLinecap="round"/>
            {[[39,46],[47,41]].map(([x,y])=><g key={x}>
                <circle cx={x} cy={y+1} r="4" fill={edge}/>
                <circle cx={x} cy={y} r="3.6" fill={x===39?'#ff5585':'#ffdc39'}/>
                <circle cx={x-1} cy={y-1.5} r="1.25" fill="white" opacity=".8"/>
            </g>)}
        </g>
    </svg>
}
