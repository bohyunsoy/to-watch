import { sendNotification, type PushSubscription } from 'web-push'
import { createClient } from '@supabase/supabase-js'

const pushHosts = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
  'notify.windows.com',
]
export function validSubscription(value: PushSubscription) {
  if (!value || typeof value.endpoint !== 'string' || value.endpoint.length > 800 || !value.keys)
    return false
  try {
    const target = new URL(value.endpoint)
    return (
      target.protocol === 'https:' &&
      !target.port &&
      !target.username &&
      !target.password &&
      pushHosts.some((host) => target.hostname === host || target.hostname.endsWith('.' + host)) &&
      /^[\w-]{20,160}$/.test(value.keys.p256dh) &&
      /^[\w-]{12,70}$/.test(value.keys.auth)
    )
  } catch {
    return false
  }
}
export function pushConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY,
    privateKey = process.env.VAPID_PRIVATE_KEY,
    subject = process.env.VAPID_SUBJECT
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && secret
    ? createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
    : null
}
export async function push(subscription: PushSubscription, body: string, tag: string) {
  const vapidDetails = pushConfig()
  if (!vapidDetails || !validSubscription(subscription)) return
  await sendNotification(subscription, JSON.stringify({ title: 'Too Watch', body, tag }), {
    TTL: 86400,
    timeout: 5000,
    vapidDetails,
  })
}
