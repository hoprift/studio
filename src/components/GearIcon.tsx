import { useId } from 'react'

export function GearIcon() {
    const id=useId()
    return <svg className="game-icon" width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
            <linearGradient id={id+'-face'} x2=".45" y2="1">
                <stop stopColor="#fffaff"/>
                <stop offset=".35" stopColor="#d8caff"/>
                <stop offset=".72" stopColor="#ac85ff"/>
                <stop offset="1" stopColor="#7950ed"/>
            </linearGradient>
            <linearGradient id={id+'-edge'}>
                <stop stopColor="#8258ef"/>
                <stop offset=".45" stopColor="#492694"/>
                <stop offset="1" stopColor="#6740cb"/>
            </linearGradient>
            <clipPath id={id+'-gear'}>
                <circle r="21"/>
                {Array.from({length:8},(_,i)=>
                    <rect key={i} x="-5.5" y="-28" width="11" height="14" rx="3" transform={'rotate('+45*i+')'}/>
                )}
            </clipPath>
        </defs>
        <g transform="translate(33 29) rotate(14) scale(.93 1)">
            <rect x="-28" y="-28" width="56" height="56" clipPath={`url(#${id}-gear)`} transform="translate(0 6)" fill={`url(#${id}-edge)`}/>
            <rect x="-28" y="-28" width="56" height="56" clipPath={`url(#${id}-gear)`} transform="translate(0 3)" fill="#7953d9"/>
            <rect x="-28" y="-28" width="56" height="56" clipPath={`url(#${id}-gear)`} fill={`url(#${id}-face)`}/>
            <circle r="14" fill="#f3edff"/>
            <circle cy="-1" r="13" fill="#653eb9"/>
            <circle cy="1" r="11" fill="#ffbf31"/>
            <circle cy="-1" r="11" fill="#ffe576"/>
            <circle cy="-1" r="7" fill="#37235e"/>
            <path d="M-6 2a7 7 0 0 1 12 0A6 6 0 0 1-6 2" fill="#201930"/>
            <path d="M-18-6q2-6 8-10M-3-25h5M-9-5q2-5 7-5" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round"/>
        </g>
    </svg>
}
