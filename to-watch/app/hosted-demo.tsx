import { createRoot } from 'react-dom/client'
import WatchApp from './watch-app'
import { initialState } from '../lib/demo'

const mount = document.getElementById('app')
if (!mount) throw new Error('Missing application root')
createRoot(mount).render(<WatchApp seed={initialState()} />)
