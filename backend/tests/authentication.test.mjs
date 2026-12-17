import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'

async function withServer(verifyToken, run) {
  const app = createApp({ verifyToken })
  const server = app.listen(0, '127.0.0.1')

  try {
    await new Promise(resolve => server.once('listening', resolve))
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
}

async function request(base, authorization, route = '/api/concierge/chat') {
  return fetch(`${base}${route}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authorization === undefined ? {} : { Authorization: authorization }),
    },
    body: '{}',
  })
}

test('Guest requests bypass token verification', async () => {
  let calls = 0

  await withServer(async () => {
    calls++
    throw new Error('Unexpected verification')
  }, async base => {
    const response = await request(base)
    assert.equal(response.status, 400)
    assert.equal(calls, 0)
  })
})

test('Valid token passes authentication on both AI routes', async () => {
  let calls = 0

  await withServer(async token => {
    calls++
    assert.equal(token, 'valid-test-token')
    return { data: { user: { id: 'test-user' } }, error: null }
  }, async base => {
    for (const route of ['/api/trips/generate', '/api/concierge/chat']) {
      const response = await request(base, 'Bearer valid-test-token', route)
      assert.equal(response.status, 400)
    }
    assert.equal(calls, 2)
  })
})

test('Invalid token is rejected without guest fallback', async () => {
  await withServer(async () => ({
    data: { user: null },
    error: { status: 401 },
  }), async base => {
    const response = await request(base, 'Bearer invalid-token')
    assert.equal(response.status, 401)
    assert.equal((await response.json()).error.code, 'INVALID_AUTH_TOKEN')
  })
})

test('Malformed authorization header is rejected', async () => {
  let calls = 0

  await withServer(async () => {
    calls++
  }, async base => {
    const response = await request(base, 'Basic invalid-token')
    assert.equal(response.status, 401)
    assert.equal(calls, 0)
  })
})

test('Authentication service failure returns 503', async () => {
  await withServer(async () => {
    throw new Error('Service unavailable')
  }, async base => {
    const response = await request(base, 'Bearer test-token')
    assert.equal(response.status, 503)
    assert.equal((await response.json()).error.code, 'AUTH_UNAVAILABLE')
  })
})
