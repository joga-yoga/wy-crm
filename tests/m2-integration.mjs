import { preview } from 'vite'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '@playwright/test')
const root = process.env.M2_ROOT
assert(root && root !== process.cwd())
assert(process.env.M2_BACKEND, 'Set M2_BACKEND to the matching wy-backend worktree')
const backend = spawn('bash', ['tests/m2-postgres.sh'], { stdio: ['pipe', 'pipe', 'inherit'] })
const lines = createInterface({ input: backend.stdout })[Symbol.asyncIterator]()
async function next() {
  while (true) {
    const { value, done } = await lines.next()
    if (done) throw new Error('Backend bridge stopped')
    if (value.startsWith('M2:')) return JSON.parse(value.slice(3))
  }
}
async function request(req) {
  backend.stdin.write(JSON.stringify(req) + '\n')
  return next()
}
const origin = 'http://127.0.0.1:4299'
const server = await preview({ root, preview: { host: '127.0.0.1', port: 4299, strictPort: true } })
const browser = await chromium.launch()
try {
  const ids = await next()
  const p = await browser.newPage({ serviceWorkers: 'block' })
  p.setDefaultTimeout(7500)
  const errors = []
  const confirmations = []
  let interruptRoom = true
  const timings = { preview: [], confirm: [] }
  let preview,
    queue = Promise.resolve()
  await p
    .context()
    .addCookies([{ url: origin, name: 'wy_crm_access_token', value: JSON.stringify('synthetic') }])
  p.on('pageerror', (err) => errors.push(err.name))
  await p.route('**/*', async (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      method = req.method()
    if (url.origin !== origin) return r.abort()
    if (!url.pathname.startsWith('/fixture/')) return method === 'GET' ? r.continue() : r.abort()
    const path = url.pathname.slice(8) + url.search
    const body = method === 'POST' ? req.postDataJSON() : undefined
    assert.equal(req.headers().authorization, 'Bearer synthetic')
    if (path.endsWith('/confirm') && body.id === ids.room && interruptRoom) {
      interruptRoom = false
      return r.abort('failed')
    }
    const started = performance.now()
    const result = await (queue = queue.then(() => request({ path, body, method })))
    if (result.status !== 200) errors.push([method, path.split('/').slice(0, 4).join('/'), result.status])
    if (path.endsWith('/preview')) {
      timings.preview.push(Math.round(performance.now() - started))
      preview = JSON.parse(result.body)
    }
    if (path.endsWith('/confirm')) {
      timings.confirm.push(Math.round(performance.now() - started))
      confirmations.push(body)
      // Lose the response after an actual commit. The UI must refresh once and never replay.
      if (body.id === ids.legacy) return r.abort('failed')
    }
    return r.fulfill({ ...result, contentType: 'application/json' })
  })
  const go = (path) => p.goto(origin + path, { waitUntil: 'domcontentloaded' })
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const open = async (name) => btn('Delete ' + name).click()
  const dialog = p.getByRole('alertdialog')
  async function confirm(scope, id, action = 'Delete ' + scope) {
    const count = confirmations.length
    await dialog
      .getByRole('heading', { name: 'Delete', exact: true })
      .or(dialog.getByRole('heading', { name: 'Remove links or adjust access' }))
      .first()
      .waitFor()
    assert.equal(preview.target.scope, scope)
    if (id) assert.equal(preview.target.id, id)
    assert.deepEqual(preview.blockers, [])
    await dialog.getByRole('button', { name: action, exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(confirmations.length, count + 1)
    assert.equal(confirmations[count].revision, preview.revision)
    assert.deepEqual(errors, [])
    console.log('PASS', scope)
  }
  await go('/')
  await p.locator('tbody a').first().waitFor()
  await go('/studios')
  await btn('Edit Alpha').click()
  const room = (name) =>
    p.getByText(name, { exact: true }).locator('..').getByRole('button', { name: 'Delete room' })
  await room('Occupied').click()
  await p.getByText('Removal blocked').waitFor()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  assert.equal(confirmations.length, 0)
  await room('Free').click()
  await dialog.getByRole('button', { name: 'Delete room', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(interruptRoom, false)
  assert.equal(confirmations.length, 0)
  // The request never arrived. Only a new explicit review can remove this same room.
  await room('Free').click()
  await confirm('room', ids.room)
  await btn('Remove membership').click()
  await confirm('membership', ids.membership, 'Remove membership')
  await btn('Cancel').click()
  await p.getByRole('tab', { name: 'Class templates' }).click()
  await p
    .getByText(/Offer ·/)
    .locator('..')
    .getByRole('button')
    .click()
  await confirm('class', ids.series, 'Delete entire series')
  for (const kind of ['retreat', 'workshop', 'course']) {
    await go('/' + kind + 's')
    await open('Offer')
    await confirm(kind)
  }
  await go('/locations')
  await open('Venue')
  await confirm('location', ids.location)
  await go('/studios')
  await open('Alpha')
  await confirm('studio', ids.studio)
  await open('Beta')
  await confirm('studio', ids.second)
  await go('/instructors')
  await open('Teacher')
  await confirm('instructor', ids.teacher)
  await go('/partners')
  await open('Company')
  await confirm('partner', ids.partner)
  await go('/admin-users')
  const term = p.getByRole('searchbox')
  await term.fill('legacy')
  await open('legacy-malformed')
  await confirm('account', ids.legacy)
  await p.getByText('No users found.').waitFor()
  assert.equal(await term.inputValue(), 'legacy')
  assert.equal(confirmations.filter((body) => body.id === ids.legacy).length, 1)
  await term.fill('member')
  await open('member2@example.com')
  await confirm('account', ids.full, 'Delete account and partner')
  await p.getByText('member@example.com', { exact: false }).first().waitFor()
  await go('/')
  await p.getByText('member@example.com').waitFor()
  assert.equal(await p.locator('tbody tr').count(), 2)
  assert.equal(await request({ done: true }), 'ok')
  assert.deepEqual(errors, [])
  console.log('PASS database and session checks')
  for (const [phase, values] of Object.entries(timings)) {
    values.sort((a, b) => a - b)
    console.log(
      phase,
      'requests',
      values.length,
      'median ms',
      (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2,
      'max ms',
      values[values.length - 1]
    )
  }
} finally {
  backend.stdin.end()
  await browser.close()
  await server.close()
}
