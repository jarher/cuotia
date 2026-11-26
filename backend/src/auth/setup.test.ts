import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

describe('GET /api/setup', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('indica que el registro está abierto cuando no hay usuarios', async () => {
    const response = await app.request('/api/setup')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ open: true })
  })
})
