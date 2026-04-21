const VIEWS_KEY = 'pageviews:total'
const UNIQUE_KEY = 'pageviews:unique'

const json = (body, init = {}) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  })

export async function handlePageViews(request, env) {
  const method = request.method

  if (method === 'GET') {
    try {
      const kv = env.SESSIONS
      if (!kv) {
        return json(
          { error: 'SESSIONS KV binding not available' },
          { status: 503 }
        )
      }

      const [totalViews, uniqueVisitors] = await Promise.all([
        kv.get(VIEWS_KEY),
        kv.get(UNIQUE_KEY),
      ])

      return json({
        totalViews: parseInt(totalViews || '0', 10),
        uniqueVisitors: parseInt(uniqueVisitors || '0', 10),
      })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'KV error' },
        { status: 500 }
      )
    }
  }

  if (method === 'POST') {
    try {
      const kv = env.SESSIONS
      if (!kv) {
        return json(
          { error: 'SESSIONS KV binding not available' },
          { status: 503 }
        )
      }

      const body = await request.json().catch(() => ({}))
      const visitorId =
        body.visitorId ||
        `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`

      const currentTotal = await kv.get(VIEWS_KEY)
      const newTotal = (parseInt(currentTotal || '0', 10) + 1).toString()
      await kv.put(VIEWS_KEY, newTotal)

      const visitorKey = `visitor:${visitorId}`
      const existingVisitor = await kv.get(visitorKey)

      let isNewVisitor = false
      if (!existingVisitor) {
        isNewVisitor = true
        await kv.put(visitorKey, '1', { expirationTtl: 86400 })
        const currentUnique = await kv.get(UNIQUE_KEY)
        const newUnique = (parseInt(currentUnique || '0', 10) + 1).toString()
        await kv.put(UNIQUE_KEY, newUnique)
      }

      return json({
        success: true,
        totalViews: parseInt(newTotal, 10),
        isNewVisitor,
        visitorId,
      })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'KV error' },
        { status: 500 }
      )
    }
  }

  return json({ error: 'Method not allowed' }, { status: 405 })
}
