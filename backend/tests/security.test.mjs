import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'

async function withServer(options, run) {
  const opts = typeof options === 'function' ? {} : options
  const cb = typeof options === 'function' ? options : run
  const app = createApp(opts)
  const server = app.listen(0, '127.0.0.1')

  try {
    await new Promise(resolve => server.once('listening', resolve))
    const base = `http://127.0.0.1:${server.address().port}`
    await cb(base)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
}

test('Security headers are enabled and Express identity is hidden', async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/api/health`)

    assert.equal(response.status, 200)
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.ok(response.headers.get('x-frame-options'))
    assert.equal(response.headers.get('x-powered-by'), null)
  })
})

test('Planner rate limiter blocks excessive requests', async () => {
  await withServer(async base => {
    for (let i = 0; i < 4; i++) {
      const response = await fetch(`${base}/api/trips/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })

      assert.equal(response.status, i < 3 ? 400 : 429)

      const body = await response.json()

      if (i === 3) {
        assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED')
        assert.ok(response.headers.get('retry-after'))
      }
    }
  })
})

test('Concierge rate limiter blocks excessive requests', async () => {
  await withServer(async base => {
    for (let i = 0; i < 11; i++) {
      const response = await fetch(`${base}/api/concierge/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })

      assert.equal(response.status, i < 10 ? 400 : 429)

      const body = await response.json()

      if (i === 10) {
        assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED')
        assert.ok(response.headers.get('retry-after'))
      }
    }
  })
})

test('Authenticated planner (10/15min), independent account counters, and shared IP limit (30/15min)', async () => {
  await withServer(
    {
      verifyToken: async (token) => ({
        data: { user: { id: token } },
        error: null,
      }),
    },
    async (base) => {
      const hitPlanner = (userId) =>
        fetch(`${base}/api/trips/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userId}`,
          },
          body: '{}',
        })

      // User 1 gets 10 requests before hitting per-account limit (11th => 429)
      for (let i = 0; i < 11; i++) {
        const res = await hitPlanner('planner-user-1')
        assert.equal(res.status, i < 10 ? 400 : 429)
      }

      // User 2 has an independent counter and still gets 10 requests
      for (let i = 0; i < 10; i++) {
        const res = await hitPlanner('planner-user-2')
        assert.equal(res.status, 400)
      }

      // User 3 gets 10 more requests (total 30 allowed across the shared IP: 10 + 10 + 10 = 30)
      // Note: planner-user-1's 11th request was rejected by identity limiter (after IP limiter counted it).
      // Use a fresh server below or check remaining shared IP budget: 10 + 1 (rejected) + 10 + 9 = 30
      for (let i = 0; i < 9; i++) {
        const res = await hitPlanner('planner-user-3')
        assert.equal(res.status, 400)
      }

      // 31st request from this IP (even for a brand-new user) hits shared IP limit (30/15min)
      const sharedIpBlocked = await hitPlanner('planner-user-4')
      assert.equal(sharedIpBlocked.status, 429)
      assert.equal((await sharedIpBlocked.json()).error.code, 'RATE_LIMIT_EXCEEDED')
    },
  )
})

test('Authenticated concierge (30/15min), independent account counters, and shared IP limit (90/15min)', async () => {
  await withServer(
    {
      verifyToken: async (token) => ({
        data: { user: { id: token } },
        error: null,
      }),
    },
    async (base) => {
      const hitConcierge = (userId) =>
        fetch(`${base}/api/concierge/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userId}`,
          },
          body: '{}',
        })

      // User 1 gets 30 requests, 31st hits account limit (429)
      for (let i = 0; i < 31; i++) {
        const res = await hitConcierge('chat-user-1')
        assert.equal(res.status, i < 30 ? 400 : 429)
      }

      // User 2 has an independent counter (30 requests)
      for (let i = 0; i < 30; i++) {
        const res = await hitConcierge('chat-user-2')
        assert.equal(res.status, 400)
      }

      // User 3 uses remaining 29 requests on the shared IP (31 + 30 + 29 = 90)
      for (let i = 0; i < 29; i++) {
        const res = await hitConcierge('chat-user-3')
        assert.equal(res.status, 400)
      }

      // 91st request from this IP (even for a new user) hits shared IP limit (90/15min)
      const sharedIpBlocked = await hitConcierge('chat-user-4')
      assert.equal(sharedIpBlocked.status, 429)
      assert.equal((await sharedIpBlocked.json()).error.code, 'RATE_LIMIT_EXCEEDED')
    },
  )
})
