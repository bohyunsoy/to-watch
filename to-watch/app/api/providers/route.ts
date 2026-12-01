import { adapter, live } from '../../../lib/server'
export async function GET(request: Request) {
  const region = new URL(request.url).searchParams.get('region') ?? 'KR'
  if (!/^[A-Z]{2}$/.test(region))
    return Response.json({ error: '지역을 확인해주세요.' }, { status: 400 })
  try {
    return Response.json({ demo: !live(), catalog: live() ? await adapter.catalog(region) : null })
  } catch {
    return Response.json({ error: 'OTT 정보를 불러오지 못했어요.' }, { status: 502 })
  }
}
