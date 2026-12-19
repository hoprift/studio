import { Header } from './Header'
import './skeleton.css'

export function StudioSkeleton() {
    const project = location.pathname.startsWith('/project/') || location.hash.startsWith('#session/')
    return <>
        <Header loading/>
        <div className="studio skeleton" role="status" aria-label="Loading Studio" aria-busy="true">
            <div className="sidebar" aria-hidden="true">
                <i className="toggle"/>
                <i className="new-game"/>
                <div className="lists">
                    {[70,55,80,62].map(width => <div key={width}>
                        <i className="mini"/><i style={{width:width+'%'}}/>
                    </div>)}
                </div>
                <i className="settings"/>
            </div>
            <main aria-hidden="true">
                {project ? <div className="session">
                    <div className="workspace">
                        <div className="panel"><i/><i/><i/></div>
                        <div/><i className="preview-placeholder"/>
                    </div>
                </div> : <div className="library">
                    <div className="intro">
                        <i/>
                        <div className="prompt"><i/><div className="row"><i/><i/></div></div>
                    </div>
                    <div className="row"><i/><i/></div>
                    <div className="cards">
                        {[1,2,3].map(key => <div className="tile" key={key}>
                            <i className="art"/>
                            <div className="details"><i/><i/></div>
                            <div className="tools"><i/><i/></div>
                        </div>)}
                    </div>
                </div>}
            </main>
        </div>
    </>
}
