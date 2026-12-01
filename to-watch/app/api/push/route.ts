import { adminClient, pushConfig, validSubscription } from '../../../lib/push'
export async function GET() {
  return Response.json({ key: adminClient() ? (pushConfig()?.publicKey ?? null) : null })
}
async function change(request: Request) {
  const db = adminClient()
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!db || !pushConfig())
    return Response.json({ error: '알림 서버 설정이 필요해요.' }, { status: 503 })
  if (!token) return Response.json({ error: '로그인이 필요해요.' }, { status: 401 })
  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser(token)
  if (authError || !user) return Response.json({ error: '다시 로그인해주세요.' }, { status: 401 })
  try {
    const subscription = await request.json()
    if (!validSubscription(subscription))
      return Response.json({ error: '지원하는 브라우저의 알림 구독이 필요해요.' }, { status: 400 })
    const { error } =
      request.method === 'DELETE'
        ? await db
            .from('push_subscriptions')
            .delete()
            .eq('user_id', user.id)
            .eq('endpoint', subscription.endpoint)
        : await db
            .from('push_subscriptions')
            .upsert(
              { user_id: user.id, endpoint: subscription.endpoint, subscription },
              { onConflict: 'user_id,endpoint' },
            )
    if (error) throw error
    return Response.json({ ok: true })
  } catch {
    return Response.json({ error: '알림 설정을 저장하지 못했어요.' }, { status: 502 })
  }
}
export const POST = change
export const DELETE = change
