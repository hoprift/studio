import { GameIcon, UsageIcon } from '@hoprift/components/icons/studio'
import { PlatformIcon } from '@hoprift/components/icons/platform'
import type { Profile } from '../lib/model'
import { PlayerAvatar } from '@hoprift/components/studio'
import { platform } from '../lib/session'

const home = platform+'/'
const number = new Intl.NumberFormat('en-US')
export function Header({account,runs=0,children,loading}:{account?:Profile,runs?:number,children?:React.ReactNode,loading?:boolean}) {
    const art = account?.plan.toLowerCase()==='studio' ? 'crown' : account?.plan.toLowerCase()==='creator' ? 'rocket' : 'console'
    return <header><div className="shell">
            <a className="logo" href={home}><svg viewBox="0 0 52 50" aria-hidden="true">
                <path fill="currentColor" d="M10 19C3-1 16-6 21 9l2 7h5l4-10c6-12 17-5 10 13C59 32 49 49 26 49S-7 32 10 19"/>
                <path stroke="var(--purple)" strokeWidth="4.6" strokeLinecap="round" d="M18 30v5m16-5v5"/>
            </svg>hoprift</a><b>Studio</b>
            {children}

            {account && <a className="balance" href={home+'#pricing'} aria-label={number.format(account.credits)+' tokens, view pricing'} aria-describedby="usage">
                <PlatformIcon name="coin" className="loot coin"/>{number.format(account.credits)}
                <span id="usage" role="tooltip">
                    <span><PlatformIcon name="coin" className="loot coin"/>Tokens left<strong>{number.format(account.credits)}</strong></span>
                    <span>{art==='console'?<GameIcon/>:<PlatformIcon name={art} className="loot"/>}Plan<strong>{account.plan}</strong></span>
                    <span><UsageIcon/>Usage<strong>{number.format(runs)} {runs===1?'playtest':'playtests'}</strong></span>
                    <span>Local builds &amp; Ask<strong>0 tokens</strong></span>
                    <small>View plans ↗</small>
                </span>
            </a>}
            {loading ? <div className="account-skeleton" aria-hidden="true"><i/><i/></div> :
            <a className="profile" aria-label={account?.name ?? 'Profile'} href={home+'#profile'}>
                {account && <PlayerAvatar code={account.code}/>}
                <span>{account ? account.name : 'Profile'}</span>
            </a>}
        </div></header>
}
