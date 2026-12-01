import { createClient } from '@supabase/supabase-js'
import type { State } from './model'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const supabase = url && key ? createClient(url, key) : null
const storage = 'to-watch-v1'
export function readState(): State | null {
  try {
    const data = JSON.parse(localStorage.getItem(storage) || 'null')
    return data?.pref && data?.plans ? data : null
  } catch {
    return null
  }
}
export function saveState(state: State) {
  localStorage.setItem(storage, JSON.stringify(state))
}
export async function loadRemote(user: string) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('user_state')
    .select('state,revision')
    .eq('user_id', user)
    .maybeSingle()
  if (error) throw error
  return data as { state: State; revision: number } | null
}
export async function syncRemote(user: string, state: State, revision: number | null) {
  if (!supabase) return false
  const query =
    revision === null
      ? supabase.from('user_state').insert({ user_id: user, state, revision: 1 })
      : supabase
          .from('user_state')
          .update({ state, revision: revision + 1 })
          .eq('user_id', user)
          .eq('revision', revision)
  const { data, error } = await query.select('revision').maybeSingle()
  if (error && error.code !== '23505') throw error
  return data?.revision as number | undefined
}
