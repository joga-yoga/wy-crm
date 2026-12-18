/** Run against dist with the default API origin. Every request is intercepted. */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname } from 'node:path'

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT || '@playwright/test'
)
const browser = await chromium.launch()
const context = await browser.newContext()
const origin = 'http://127.0.0.1:4123'
const base = '/crm/admin/directory/listings/A/offers'
const revision = '2026-10-25T10:00:00+00:00'
const id = '536306ae-722e-43ff-9af7-75100227270f'
const branch = {
  external_id: 'A',
  name: 'Yoga A',
  city: 'Testowo',
  address: 'Droga 1',
  city_slug: 'testowo',
  categories: [],
  edited_fields: [],
  state: 'live',
  offer_eligible: true,
}
const requests = []
const errors = []
let reads = 0
let eligible = true
let release
const waiting = new Promise((resolve) => {
  release = resolve
})
context.setDefaultTimeout(5000)
await context.addCookies([
  { url: origin, name: 'wy_crm_access_token', value: '"fixture"' },
])
context.on('page', (page) => {
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('dialog', (d) => {
    errors.push(d.message())
    void d.dismiss()
  })
})
await context.route('**/*', async (route) => {
  const request = route.request()
  const url = new URL(request.url())
  const path = url.pathname
  if (url.origin === origin) {
    const file = path.startsWith('/assets/') ? path : '/index.html'
    return route.fulfill({
      body: await readFile('dist' + file),
      contentType:
        { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[
          extname(file)
        ] || 'application/octet-stream',
    })
  }
  if (url.hostname !== 'localhost' || !path.startsWith('/crm/'))
    return route.abort()
  const headers = { 'access-control-allow-origin': origin }
  const respond = (json, status = 200) =>
    route.fulfill({ json, status, headers })
  if (request.method() === 'POST') {
    requests.push([
      path,
      [...url.searchParams],
      request.postData(),
      await request.headerValue('authorization'),
    ])
    if (requests.length === 1) {
      await waiting
      return respond({ detail: 'must stay silent' }, 503)
    }
    eligible = false
    return route.fulfill({ status: 204, headers })
  }
  if (path.endsWith('/me'))
    return respond({
      id: 'actor',
      email: 'actor@example.test',
      role: 'SUPERADMIN',
    })
  if (path.endsWith('/cities'))
    return respond([{ slug: 'testowo', name: 'Testowo', listings: 1 }])
  if (path.endsWith('/listings'))
    return respond({ items: [branch], total: 1, limit: 50 })
  if (path === base) {
    reads++
    return respond(
      ['First', 'Second', 'Closed', 'Withdrawn'].map((title, i) => ({
        title,
        id: id.slice(0, -1) + (i || 'f'),
        kind: 'workshop',
        revision,
        path: i === 3 ? null : '/wydarzenia/' + i,
        public: i !== 3,
        can_send_email: i < 2 && eligible,
      }))
    )
  }
  return respond([])
})
const buttons = (page) =>
  page.getByRole('button', { name: 'Send email', exact: true })
async function open() {
  const page = await context.newPage()
  await page.goto(origin + '/directory?city=testowo')
  await page.getByRole('button', { name: 'URL or text' }).click()
  await buttons(page).first().waitFor()
  assert.equal(await buttons(page).count(), 3)
  assert.ok(await buttons(page).nth(2).isDisabled())
  return page
}
async function checkDisabled(page, disabled) {
  await page.waitForFunction((disabled) => {
    const actions = [...document.querySelectorAll('button')].filter(
      (b) => b.textContent.trim() === 'Send email'
    )
    return (
      actions.length === 3 &&
      actions.slice(0, 2).every((b) => b.disabled === disabled)
    )
  }, disabled)
}
try {
  const first = await open()
  const second = await open()
  assert.deepEqual(requests, [])
  const posted = first.waitForRequest(/send-email\?/)
  await buttons(first).first().click()
  await posted
  await Promise.all([first, second].map((p) => checkDisabled(p, true)))
  await buttons(second)
    .nth(1)
    .evaluate((b) => b.click())
  assert.deepEqual(requests, [
    [
      base + '/' + id + '/send-email',
      [['revision', revision]],
      null,
      'Bearer fixture',
    ],
  ])
  release()
  await Promise.all([first, second].map((p) => checkDisabled(p, false)))
  assert.equal(requests.length, 1)
  assert.ok(reads >= 4)
  const refreshed = first.waitForResponse(
    (response) => new URL(response.url()).pathname === base && !eligible
  )
  await buttons(first).nth(1).click()
  await refreshed
  await Promise.all([first, second].map((p) => checkDisabled(p, true)))
  await checkDisabled(await open(), true)
  assert.equal(requests.length, 2)
  assert.equal(requests[1][0], base + '/' + id.slice(0, -1) + '1/send-email')
  assert.equal(
    await first.locator('[data-sonner-toast], [role="dialog"]').count(),
    0
  )
  assert.doesNotMatch(
    await first.locator('body').innerText(),
    /must stay silent|Dzień dobry|recipient|delivery/i
  )
  assert.deepEqual(errors, [])
} finally {
  release()
  await browser.close()
}
