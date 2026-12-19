import { useId } from 'react'

type Tool = 'Assets' | 'Context' | 'History' | 'Settings'

export function SidebarIcon({name}:{name:Tool}) {
    const id=useId()
    const face='url(#'+id+'-face)'
    const edge='url(#'+id+'-edge)'
    const gold='url(#'+id+'-gold)'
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
            <linearGradient id={id+'-gold'} x2=".2" y2="1">
                <stop stopColor="#fff5aa"/>
                <stop offset=".5" stopColor="#ffe576"/>
                <stop offset="1" stopColor="#ffb528"/>
            </linearGradient>
            {name==='Settings' && <clipPath id={id+'-gear'}>
                <circle r="21"/>
                {Array.from({length:8},(_,i)=>
                    <rect key={i} x="-5.5" y="-28" width="11" height="14" rx="3" transform={'rotate('+45*i+')'}/>
                )}
            </clipPath>}
        </defs>
        {name==='Assets' && <g strokeLinejoin="round">
            <path fill={edge} stroke={edge} strokeWidth="5" d="M7 19 32 6 57 19V46L32 59 7 46Z"/>
            <path fill={face} stroke={face} strokeWidth="4" d="M7 17 32 4 57 17V42L32 55 7 42Z"/>
            <path fill="#7443d6" d="M32 30 59 16V41Q59 43 57 44L32 57Z"/>
            <path fill="#4a249b" opacity=".42" d="M5 16 32 30V57L7 44Q5 43 5 41Z"/>
            <path fill="none" stroke="#f4eaff" strokeWidth="2" d="M6 17 32 30 58 17M32 30V55"/>
            <path fill="#77419b" d="M15 23 25 28V40L15 35Z"/>
            <path fill={gold} d="M15 21 41 7 51 12 25 26V38L15 33Z"/>
            <path fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" d="M10 15 28 6M17 22 23 25"/>
        </g>}
        {name==='Context' && <g transform="rotate(-9 32 32)">
            <rect x="14" y="10" width="42" height="51" rx="7" fill={edge}/>
            <rect x="10" y="7" width="43" height="51" rx="7" fill="#9364ef"/>
            <rect x="9" y="3" width="42" height="51" rx="7" fill={face}/>
            <path d="M13 18V11Q13 7 18 7H29" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"/>
            <path d="M19 21H28M19 31H41M19 41H34" fill="none" stroke="#5b339e" strokeWidth="4.5" strokeLinecap="round"/>
            <path fill="#8751bc" d="M35 5H48V27L41 22 35 27Z"/>
            <path fill={gold} d="M34 3H47V24L40.5 19 34 24Z"/>
        </g>}
        {name==='History' && <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="34" cy="35" r="26" fill={edge}/>
            <circle cx="34" cy="30" r="26" fill={face}/>
            <circle cx="34" cy="30" r="19" fill="#6741b4"/>
            <circle cx="34" cy="32" r="18" fill="#362359"/>
            <path d="M34 19V31L43 36" stroke={gold} strokeWidth="5" fill="none"/>
            <path d="M9 29A25 25 0 0 1 43 7" fill="none" stroke={face} strokeWidth="7"/>
            <path d="M2 23 10 36 22 25Z" fill="#a66026" stroke="#a66026" strokeWidth="3"/>
            <path d="M2 20 10 33 22 22Z" fill={gold} stroke={gold} strokeWidth="3"/>
            <path d="M16 13Q22 6 32 6" fill="none" stroke="white" strokeWidth="2.5"/>
        </g>}
        {name==='Settings' && <g transform="translate(33 29) rotate(14) scale(.93 1)">
            <rect x="-28" y="-28" width="56" height="56" clipPath={`url(#${id}-gear)`} transform="translate(0 6)" fill={edge}/>
            <rect x="-28" y="-28" width="56" height="56" clipPath={`url(#${id}-gear)`} transform="translate(0 3)" fill="#7953d9"/>
            <rect x="-28" y="-28" width="56" height="56" clipPath={`url(#${id}-gear)`} fill={face}/>
            <circle r="14" fill="#f3edff"/>
            <circle cy="-1" r="13" fill="#653eb9"/>
            <circle cy="1" r="11" fill="#ffbf31"/>
            <circle cy="-1" r="11" fill="#ffe576"/>
            <circle cy="-1" r="7" fill="#37235e"/>
            <path d="M-6 2a7 7 0 0 1 12 0A6 6 0 0 1-6 2" fill="#201930"/>
            <path d="M-18-6q2-6 8-10M-3-25h5M-9-5q2-5 7-5" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round"/>
        </g>}
    </svg>
}
