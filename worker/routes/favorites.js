const json = (body, init = {}) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  })

export async function handleFavorites(request, env) {
  const url = new URL(request.url)
  const method = request.method

  if (method === 'GET') {
    const userId = url.searchParams.get('user_id') || 'public'
    try {
      const { results } = await env.DB.prepare(
        'SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC'
      )
        .bind(userId)
        .all()
      return json({ favorites: results })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'Database error' },
        { status: 500 }
      )
    }
  }

  if (method === 'POST') {
    try {
      const body = await request.json()
      const {
        user_id = 'public',
        coin_id,
        coin_name,
        coin_symbol,
        coin_image,
      } = body

      if (!coin_id) return json({ error: 'coin_id is required' }, { status: 400 })

      await env.DB.prepare(
        'INSERT OR IGNORE INTO favorites (user_id, coin_id, coin_name, coin_symbol, coin_image, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
        .bind(
          user_id,
          coin_id,
          coin_name || null,
          coin_symbol || null,
          coin_image || null,
          Date.now()
        )
        .run()

      return json({ success: true, coin_id })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'Database error' },
        { status: 500 }
      )
    }
  }

  if (method === 'DELETE') {
    const userId = url.searchParams.get('user_id') || 'public'
    const coinId = url.searchParams.get('coin_id')
    if (!coinId) return json({ error: 'coin_id is required' }, { status: 400 })

    try {
      await env.DB.prepare(
        'DELETE FROM favorites WHERE user_id = ? AND coin_id = ?'
      )
        .bind(userId, coinId)
        .run()
      return json({ success: true, coin_id: coinId })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'Database error' },
        { status: 500 }
      )
    }
  }

  return json({ error: 'Method not allowed' }, { status: 405 })
}
