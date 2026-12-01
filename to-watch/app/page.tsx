import WatchApp from './watch-app'
import { initialState } from '../lib/demo'
export const dynamic = 'force-dynamic'
export default function Home() {
  return <WatchApp seed={initialState()} />
}
