import { preview, createServer } from 'vite'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setTimeout as wait } from 'node:timers/promises'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '@playwright/test')
const baseline = process.argv.includes('--baseline')
// Run against an isolated source snapshot and its production build (see DEV-138).
const root = process.env.M2_ROOT
assert(root && root !== process.cwd(), 'Set M2_ROOT to an isolated build directory')
const browser = await chromium.launch()
process.env.VITE_API_URL = '/fixture'
const id = (n) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0')
// Different primary keys even for the first row of each related collection.
const collections = [
  'partners',
  'users',
  'instructors',
  'courses',
  'workshops',
  'retreats',
  'orders',
  'studios',
  'crm-users',
  'passes',
  'cards',
]
function rowId(section, n) {
  return id(n).replace('10000000', '1000' + String(collections.indexOf(section) + 1).padStart(4, '0'))
}
const userId = (n) => rowId('users', n)
const partnerId = (n) => rowId('partners', n)
const label = (n) => (n === 85 ? 'Łódź ŻÓŁĆ' : n === 2 ? 'Very long title '.repeat(15) : 'Fixture ' + n)
function record(n, section) {
  return {
    id: rowId(section, n),
    external_id: 'ext-' + n,
    slug: 'fixture-' + n,
    role: 'SUPERADMIN',
    user_id: userId(n),
    partner_id:
      (section === 'instructors' && n === 2) || (section === 'users' && n > 84) ? null : partnerId(n),
    phone_number: '+48500' + String(n).padStart(6, '0'),
    user_name: label(n),
    title: label(n),
    name: label(n),
    full_name: label(n),
    city: 'Łódź',
    city_slug: 'lodz',
    is_suppressed: false,
    is_public: true,
    email: section === 'users' && n === 85 ? 'legacy-malformed' : 'test' + n + '@example.com',
    is_verified: true,
    is_active: n !== 86,
    phone_verified: n !== 86,
    created_at: '2026-01-01',
    yoga_styles: [],
    categories: [],
    edited_fields: [],
    pricing: [],
    claimed_studio: null,
    state: 'live',
    has_page: true,
    kind: 'question',
    status: 'open',
    passes: [{ id: rowId('passes', n), name: 'Monthly', price: 20 }],
    sport_card_acceptances: [{ id: rowId('cards', n), name: 'Sport fixture' }],
    rooms: [],
    partner_links: [],
    instructor_links: [],
    amenity_ids: [],
    pending_claim_invitation_count: 1,
  }
}
async function run(mode, origin) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' })
  p.setDefaultTimeout(6000)
  const cookie = () =>
    p.context().addCookies([{ url: origin, name: 'wy_crm_access_token', value: JSON.stringify('synthetic') }])
  let role, fault, empty, writes, reads, changes, errors
  const rows = p.locator('tbody tr')
  const edit = rows.first().locator('a[href*="/edit"]').first()
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const go = (path) => p.goto(origin + path, { waitUntil: 'domcontentloaded' })
  const path = () => new URL(p.url()).pathname
  p.on('pageerror', (e) => errors.push(e.name))
  await p.route('**/*', async (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      method = req.method()
    if (url.origin !== origin) return r.abort()
    if (!url.pathname.startsWith('/fixture/')) return method === 'GET' ? r.continue() : r.abort()
    const key = url.pathname.slice(8)
    const trace = { key, method, start: Date.now() }
    if (method === 'GET' || key.endsWith('/removals/preview')) reads.push(trace)
    else writes.push({ ...trace, payload: req.postDataJSON() })
    if (req.headers().authorization !== 'Bearer synthetic') {
      errors.push('missing auth ' + key)
      return r.abort()
    }
    const failure = fault?.(key, method)
    await wait(failure?.delay ?? 30)
    trace.ms = Date.now() - trace.start
    trace.status = failure?.status ?? 200
    if (typeof trace.status === 'string') return r.abort(trace.status)
    if (trace.status !== 200) return r.fulfill({ status: trace.status, json: { detail: 'PRIVATE_ERROR' } })
    if (key.endsWith('/removals/preview')) {
      const target = req.postDataJSON()
      const linked = target.scope === 'partner' || target.id === userId(1)
      return r.fulfill({
        json: {
          target,
          revision: 'a'.repeat(64),
          label: 'Fixture review',
          account_id: linked ? userId(1) : target.id,
          partner_id: linked ? partnerId(1) : null,
          notes: [],
          owners: [],
          blockers: target.scope === 'instructor' && !target.detach_teaching ? ['Active class'] : [],
          can_detach_teaching: target.scope === 'instructor',
          remove: { users: 1 },
          keep: {},
          detach: {},
          impact: {},
          media_count: 0,
        },
      })
    }
    if (key.endsWith('/removals/confirm'))
      return r.fulfill({
        json: { revision: req.postDataJSON().revision, cleanup_failed: 0, media_retained: 0 },
      })
    if (key === '/crm/admin/recent') {
      const json = ['user', 'partner', 'retreat', 'workshop', 'course', 'studio'].map((kind) => ({
        kind,
        id: rowId(kind + 's', 1),
        label: 'Recent ' + kind,
        at: '2026-01-01',
      }))
      return r.fulfill({ json: empty === key ? [] : json })
    }
    const last = key.split('/').pop()
    const section = key === '/crm/users' || key.startsWith('/crm/users/') ? 'crm-users' : key.split('/')[3]
    let json =
      empty === key
        ? []
        : Array.from({ length: key === '/crm/users' ? 3 : section === 'users' ? 86 : 85 }, (_, i) => ({
            ...record(i + 1, section),
            ...changes.get(key + '/' + rowId(section, i + 1)),
          }))
    if (key === '/crm/auth/me') json = { ...record(1, 'crm-users'), role }
    if (key.endsWith('/listings')) {
      const offset = Number(url.searchParams.get('offset'))
      json = json.map((row) => changes.get(key + '/' + row.external_id) ?? row)
      if (url.searchParams.get('q') === 'Absent') json = []
      if (url.searchParams.get('q') === 'Membership')
        json = json.slice(0, 51).filter((row) => row.name !== 'Disappeared')
      json = { items: json.slice(offset, offset + 50), limit: 50, total: json.length, offset }
    } else if (key.endsWith('/cities'))
      json = [{ name: 'Łódź', slug: 'lodz', is_published: true, listings: 85 }]
    else if (key.endsWith('/removal-requests')) json = [{ ...record(1), status: 'pending' }]
    else if (key.endsWith('/ext-1')) json = { ...record(1), state: 'claimed' }
    else if ((key.includes('/directory/') && !last.startsWith('ext-')) || key === '/yoga-styles') json = []
    else if (method !== 'GET' || last.startsWith('1000') || last.startsWith('ext-')) {
      const payload = method === 'GET' ? {} : req.postDataJSON()
      if (key.includes('/partners/') && payload.name) payload.user_name = payload.name
      if (key.includes('/partners/') && payload.user_id) {
        const linked = record(Number(payload.user_id.split('-').pop()), 'users')
        payload.user_name = linked.name
        payload.phone_number = linked.phone_number
        payload.phone_verified = linked.phone_verified
      }
      json = { ...record(Number(last.split('-').pop()) || 1, section), ...changes.get(key), ...payload }
      if (method !== 'GET') changes.set(key, json)
    }
    if (key.startsWith('/crm/admin/orders/')) json.author = { id: userId(1), email: 'author@example.com' }
    await r.fulfill({ json })
  })
  async function check(name, fn) {
    if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return
    role = 'SUPERADMIN'
    fault = null
    empty = null
    writes = []
    reads = []
    changes = new Map()
    errors = []
    await cookie()
    try {
      const result = await fn()
      assert.deepEqual(errors, [])
      console.log(mode, 'PASS', name, result ?? '')
    } catch (e) {
      process.exitCode = 1
      console.log(
        mode,
        'FAIL',
        name,
        path(),
        e.message.split('\n')[0],
        e.stack.split('\n').find((s) => s.includes('m2.mjs')),
        errors
      )
    }
  }
  for (const action of ['Back', 'Cancel']) {
    await check('Partners ' + action, async () => {
      await go('/partners')
      for (let cycle = 0; cycle < 3; cycle++) {
        await edit.click()
        await p.locator('input[value="Fixture 1"]').waitFor()
        if (action === 'Back') await p.goBack()
        else await btn('Cancel').click()
        await edit.waitFor()
        assert.equal(writes.length, 0)
        await p.reload()
        await edit.waitFor()
      }
      return reads.slice(0, 8).map((t) => [t.key.replace(/1000.*/, ':id'), t.status, t.ms])
    })
  }
  for (const [section, key] of [
    ['instructors', '/crm/admin/instructors'],
    ['admin-users', '/crm/admin/users'],
    ['crm-users', '/crm/users'],
  ]) {
    await check(section + ' cold warm empty', async () => {
      const start = Date.now()
      await go('/' + section)
      const end = rows.nth(section === 'crm-users' ? 2 : section === 'admin-users' ? 85 : 84).locator('a')
      await end.first().waitFor()
      const cold = Date.now() - start
      await p.locator('a[href="/locations"]').first().click()
      await edit.waitFor()
      const now = Date.now()
      await p
        .locator('a[href="/' + section + '"]')
        .first()
        .click()
      await end.first().waitFor()
      const warm = Date.now() - now
      empty = key
      await p.reload()
      await p
        .locator('tbody')
        .getByText(/No .*found/i)
        .waitFor()
      return { cold, warm }
    })
  }
  for (const section of ['instructors', 'admin-users', 'partners', 'late']) {
    await check(section + ' injected 500', async () => {
      const key =
        section === 'admin-users' || section === 'partners' ? '/crm/admin/users' : '/crm/admin/instructors'
      fault = (k) => (k === key ? { delay: 700, status: 500 } : null)
      await go('/' + (section === 'late' ? 'instructors' : section))
      if (section === 'partners') {
        await edit.click()
        await btn('Cancel').click()
        if (!baseline) assert(!reads.some((t) => t.key === key))
      }
      if (section === 'late') {
        await p.locator('a[href="/locations"]').first().click()
        await edit.waitFor()
      }
      await wait(baseline && mode === 'prod' && !['late', 'partners'].includes(section) ? 20000 : 1600)
      console.log(
        mode,
        section,
        'GET',
        key,
        reads.filter((r) => r.key === key).map((r) => [r.status, r.ms]),
        path()
      )
      assert.equal(path(), '/' + (section === 'late' ? 'locations' : section))
      if (section === 'late' || section === 'partners') {
        await edit.waitFor()
        assert.equal(writes.length, 0)
        return
      }
      fault = null
      const n = reads.length
      await btn('Retry').click()
      await rows.nth(84).waitFor()
      assert.equal(reads.length, n + 1)
    })
  }
  for (const section of ['partners', 'locations', 'retreats', 'workshops', 'courses', 'instructors']) {
    await check(section + ' save', async () => {
      await go('/' + section)
      await rows.first().locator('button').last().click()
      await btn('Cancel').click()
      assert.equal(writes.length, 0)
      await edit.click()
      const input = p.locator(
        ['partners', 'instructors'].includes(section) ? 'input[name=name]' : 'input[name=title]'
      )
      await p.locator('input[value="Fixture 1"]').first().waitFor()
      await input.fill('Changed')
      await btn('Save').click()
      await rows.first().getByText('Changed', { exact: true }).waitFor()
      assert.equal(writes.length, 1)
      assert.equal(writes[0].key, '/crm/admin/' + section + '/' + rowId(section, 1))
      if (section === 'instructors') assert(!('partner_id' in writes[0].payload))
      else if (section !== 'partners') assert.equal(writes[0].payload.partner_id, partnerId(1))
      if (['retreats', 'workshops', 'courses'].includes(section))
        assert.equal(writes[0].payload.is_public, true)
      await p.reload()
      await rows.first().getByText('Changed', { exact: true }).waitFor()
    })
  }
  await check('Overview', async () => {
    const active = () => p.getByRole('heading', { name: 'Recent changes' }).waitFor()
    await go('/')
    await rows.nth(5).waitFor()
    assert.equal(await p.title(), 'WY CRM · Dashboard')
    assert.equal(reads.filter((r) => r.key.endsWith('/recent')).length, 1)
    await p.locator('a[href="/locations"]').first().click()
    await edit.waitFor()
    await p.goBack()
    await active()
    await p.goForward()
    await edit.waitFor()
    await p.getByRole('link', { name: 'Dashboard' }).first().click()
    await active()
    await p.keyboard.press('Control+k')
    await p.getByRole('option', { name: 'Dashboard' }).click()
    await active()
    await go('/unknown-path')
    await p.getByText('404', { exact: true }).waitFor()
    for (const url of ['/dashboard/overview', '/dashboard/analytics', '/?tab=analytics']) {
      await go(url)
      await active()
    }
    await p.reload()
    await active()
  })
  await check('Recent changes links', async () => {
    await go('/')
    for (const kind of ['user', 'partner', 'course', 'workshop', 'retreat', 'studio']) {
      const section = kind === 'user' ? 'admin-users' : kind + 's'
      const row = rows.filter({ hasText: 'Recent ' + kind })
      await row.locator('a').first().click()
      await rows.nth(2).waitFor()
      assert.equal(path(), '/' + section)
      await p.goBack()
      await row.locator('a').last().click()
      if (kind === 'studio') {
        await p.getByRole('heading', { name: 'Edit studio' }).waitFor()
        assert.equal(await p.getByRole('dialog').locator('input').first().inputValue(), 'Fixture 1')
        await btn('Cancel').click()
      } else {
        await btn('Cancel').waitFor()
        assert.equal(path(), '/' + section + '/' + rowId(kind + 's', 1) + '/edit')
      }
      await p.goBack()
    }
    await rows.nth(5).waitFor()
    assert.equal(writes.length, 0)
  })
  await check('Recent changes retry', async () => {
    fault = (k) => (k.endsWith('/recent') ? { status: 500 } : null)
    await go('/')
    await btn('Retry').waitFor()
    fault = null
    empty = '/crm/admin/recent'
    await btn('Retry').click()
    await p.getByText('No recent changes.').waitFor()
  })
  await check('Explicit teaching detach', async () => {
    await go('/instructors')
    await rows.first().locator('button').last().click()
    await p.getByText('Removal blocked').waitFor()
    assert(await btn('Delete instructor').isDisabled())
    await btn('Review detaching from classes').click()
    await btn('Detach and delete instructor').click()
    await p.getByRole('alertdialog').waitFor({ state: 'hidden' })
    assert.equal(writes.length, 1)
    assert.equal(writes[0].payload.detach_teaching, true)
    assert.equal(writes[0].payload.id, rowId('instructors', 1))
  })
  await check('Late preview and filters', async () => {
    await go('/admin-users')
    await rows.nth(85).waitFor()
    await p.getByRole('combobox', { name: 'Active', exact: true }).selectOption('false')
    await p.getByRole('combobox', { name: 'Email verified', exact: true }).selectOption('true')
    await p.getByText('test86@example.com', { exact: false }).first().waitFor()
    assert.equal(await rows.count(), 1)
    fault = (k) => (k.endsWith('/preview') ? { delay: 650 } : null)
    await rows.first().locator('button').last().click()
    await btn('Cancel').click()
    fault = null
    await p.getByRole('combobox', { name: 'Active', exact: true }).selectOption('true')
    await p.getByRole('searchbox').fill('legacy')
    await rows.first().locator('button').last().click()
    await btn('Delete account').waitFor()
    await wait(700)
    assert((await p.getByRole('alertdialog').innerText()).includes(userId(85)))
    await btn('Cancel').click()
    assert.equal(writes.length, 0)
  })
  await check('Manual removal', async () => {
    await go('/admin-users')
    const search = p.getByRole('searchbox')
    await rows.nth(85).waitFor()
    await search.fill(userId(1))
    await p.getByLabel('Has partner').selectOption('true')
    await rows.first().locator('button').last().click()
    await btn('Delete account and partner').waitFor()
    await btn('Cancel').click()
    assert.equal(writes.length, 0)
    await p.getByLabel('Has partner').selectOption('false')
    await search.fill('legacy-malformed')
    await rows.first().locator('button').last().click()
    await btn('Delete account').dblclick()
    await p.getByRole('alertdialog').waitFor({ state: 'hidden' })
    assert.equal(writes.length, 1)
    assert.equal(writes[0].payload.id, userId(85))
    assert.equal(await search.inputValue(), 'legacy-malformed')
    assert.equal(await p.getByLabel('Has partner').inputValue(), 'false')
    await p.reload()
    await p.getByText('legacy-malformed', { exact: false }).first().waitFor()
    assert.equal(await p.getByLabel('Has partner').inputValue(), 'false')
    assert.equal(await search.inputValue(), '')
    assert.equal(await rows.count(), 2)
    assert(!p.url().includes('legacy'))
  })
  for (const status of [409, 'failed']) {
    await check('Removal recovery ' + status, async () => {
      await go('/partners')
      await rows.first().locator('button').last().click()
      await btn('Review full account removal').click()
      fault = (k) => (k.endsWith('/confirm') ? { status } : null)
      await btn('Delete account and partner').click()
      if (status === 409) {
        await p.getByText(/Review the refreshed preview/).waitFor()
        await btn('Cancel').click()
      } else await p.getByRole('alertdialog').waitFor({ state: 'hidden' })
      assert.equal(writes.length, 1)
      assert.equal(writes[0].payload.id, userId(1))
      assert.equal(writes[0].payload.scope, 'account')
    })
  }
  await check('Directory', async () => {
    await go('/directory?page=2&state=live&city=lodz&q=Fixture')
    await rows.first().getByText('Fixture 51').click()
    await p.getByText('All listings', { exact: true }).first().waitFor()
    await p
      .getByText(baseline ? 'All listings' : 'Back to results', { exact: true })
      .first()
      .click()
    await rows.first().getByText('Fixture 51').waitFor()
    await p.locator('tbody a:focus').waitFor()
    assert.equal(new URL(p.url()).searchParams.get('state'), 'live')
    await rows.nth(4).getByLabel('Edit listing').click()
    await p.locator('input[name=name]').waitFor()
    await p.goBack()
    await rows.nth(4).locator('a:focus').waitFor()
    assert.equal(writes.length, 0)
  })
  for (const [route, pattern] of [
    ['/studios', /Catalogues/],
    ['/orders', /Question/],
    ['/directory/cities', /Cities/i],
    ['/directory/removal-requests', /Removal requests/i],
  ]) {
    await check(route, async () => {
      await go(route)
      await p.locator('main').getByText(pattern).first().waitFor()
      if (route === '/studios') {
        await rows.first().waitFor()
        await p.getByRole('tab', { name: 'Catalogues' }).click()
        await p
          .getByText(/SportCard catalogue/i)
          .first()
          .waitFor()
      }
    })
  }
  await check('roles', async () => {
    role = 'EDITOR'
    for (const section of ['partners', 'admin-users', 'crm-users', 'directory', 'studios', 'courses']) {
      await go('/' + section)
      await p.getByRole('heading', { name: 'Dashboard' }).waitFor()
      assert.equal(path(), '/')
    }
    assert(reads.every((r) => r.key === '/crm/auth/me'))
  })
  for (const admin of [true, false]) {
    await check('Create partner ' + admin, async () => {
      await go(admin ? '/partners/new-as-admin' : '/partners/new')
      await p.locator('[name=name]').fill('Synthetic')
      if (admin) {
        await p.locator('[name=email]').fill('new@example.com')
        await p.locator('[name=password]').fill('Synthetic1234')
        await p.locator('[name=phone_number]').fill('+48123456789')
      } else {
        await p.getByText('Select app user', { exact: true }).click()
        await p.getByRole('option', { name: /test86@example.com/ }).click()
      }
      await btn(admin ? 'Create' : 'Save').click()
      await edit.waitFor()
      assert.equal(writes.length, 1)
      assert.equal(writes[0].method, 'POST')
      assert.equal(writes[0].key, '/crm/admin/partners' + (admin ? '/create-as-admin' : ''))
      if (!admin) assert.equal(writes[0].payload.user_id, userId(86))
    })
  }
  for (const status of [401, 403, 503, 'internetdisconnected', 'timedout']) {
    await check('Failure ' + status, async () => {
      fault = (k) => (k === '/crm/admin/locations' ? { status } : null)
      await go('/locations')
      if (status === 401) {
        await p.waitForURL('**/sign-in*')
        await wait(250)
        return
      }
      await btn('Retry').waitFor()
      assert.equal(await rows.locator('a').count(), 0)
      assert(!(await p.locator('body').innerText()).includes('PRIVATE_ERROR'))
      fault = null
      await btn('Retry').click()
      await edit.waitFor()
    })
  }
  await check('Session retry', async () => {
    fault = (k) => (k === '/crm/auth/me' ? { status: 503 } : null)
    await go('/locations')
    await btn('Retry').waitFor()
    fault = null
    await btn('Retry').click()
    await edit.waitFor()
  })
  await check('Draft save failure', async () => {
    fault = (_, method) => (method === 'PATCH' ? { status: 500 } : null)
    await go('/locations/' + id(1) + '/edit')
    const field = p.locator('input[name=title]')
    await p.locator('input[value="Fixture 1"]').waitFor()
    await field.fill('Draft')
    await btn('Save').click()
    await wait(600)
    assert.equal(await field.inputValue(), 'Draft')
    assert.equal(writes.length, 1)
    assert(!(await p.locator('body').innerText()).includes('PRIVATE_ERROR'))
  })
  for (const section of [
    'partners',
    'locations',
    'retreats',
    'workshops',
    'courses',
    'crm-users',
    'instructors',
    'admin-users',
  ]) {
    await check('Table ' + section, async () => {
      await go('/' + section)
      await edit.waitFor()
      for (const width of [1440, 1280, 1024, 390]) {
        await p.setViewportSize({ width, height: 900 })
        await wait(230)
        const link = rows.nth(1).locator('a[href*="/edit"]').first()
        const box = await link.boundingBox()
        assert(box.x >= 0 && box.x + box.width <= width, 'edit outside ' + width)
        assert.match((await link.getAttribute('aria-label')) || '', /Edit/i)
        await link.focus()
        await p.keyboard.press('Tab')
        assert.match((await p.locator(':focus').getAttribute('aria-label')) || '', /Delete/i)
        assert(
          await p
            .locator(':focus')
            .evaluate((el) => el.matches(':focus-visible') && getComputedStyle(el).boxShadow !== 'none')
        )
      }
    })
    await p.setViewportSize({ width: 1440, height: 950 })
    if (['crm-users', 'instructors', 'admin-users'].includes(section)) continue
    await check('Search ' + section, async () => {
      await go('/' + section)
      await edit.waitFor()
      const count = reads.length
      const field = p.getByRole('searchbox')
      await field.fill('NoSuchFixture')
      await p.getByText(/0 of 85/).waitFor()
      await field.fill(section === 'locations' ? 'ŁÓDŹ' : section === 'partners' ? userId(85) : partnerId(85))
      await p.getByText(section === 'locations' ? '85 of 85' : '1 of 85').waitFor()
      await field.fill('łÓDŹ żółć')
      await p.getByText(/1 of 85/).waitFor()
      assert.equal(await rows.count(), 1)
      assert.equal(reads.length, count)
      assert((await edit.getAttribute('href')).includes(rowId(section, 85)))
      await edit.click()
      await btn('Cancel').click()
      await edit.waitFor()
      assert.equal(await field.inputValue(), 'łÓDŹ żółć')
      assert.equal(new URL(p.url()).search, '')
      await btn('Clear search').click()
      await rows.nth(84).waitFor()
    })
  }
  await check('Inquiry author', async () => {
    await go('/orders')
    await edit.click()
    await p.getByText('author@example.com', { exact: true }).first().waitFor()
    assert(!reads.some((r) => r.key === '/crm/admin/users'))
    await btn('Cancel').click()
    await edit.waitFor()
    assert.equal(writes.length, 0)
  })
  await check('Staff boundaries', async () => {
    role = 'SUPPORT'
    await go('/partners')
    await p.getByRole('heading', { name: 'Dashboard' }).waitFor()
    await p.keyboard.press('Control+k')
    await p.getByRole('option', { name: 'Dashboard' }).waitFor()
    assert.equal(await p.getByRole('option', { name: 'Partners' }).count(), 0)
    assert.equal(await p.locator('a[href="/partners"]').count(), 0)
    assert(reads.every((r) => r.key === '/crm/auth/me'))
    await p.context().clearCookies()
    await go('/partners')
    await p.waitForURL('**/sign-in*')
  })
  await check('App Users auxiliary failure', async () => {
    fault = (k) => (k === '/crm/users' ? { status: 503 } : null)
    await go('/admin-users')
    await rows.nth(84).waitFor()
    await btn('Retry').waitFor()
    const count = reads.filter((r) => r.key === '/crm/admin/users').length
    fault = null
    await btn('Retry').click()
    await btn('Retry').waitFor({ state: 'hidden' })
    assert.equal(reads.filter((r) => r.key === '/crm/admin/users').length, count)
  })
  await check('Slow success', async () => {
    for (const section of ['instructors', 'admin-users']) {
      fault = (k) => (k.startsWith('/crm/admin/') ? { delay: 900 } : null)
      await go('/' + section)
      await rows.nth(84).waitFor()
      assert.equal(path(), '/' + section)
    }
  })
  if (mode === 'prod')
    await check('Production focus draft', async () => {
      await go('/locations/' + id(1) + '/edit')
      const field = p.locator('input[name=title]')
      await p.locator('input[value="Fixture 1"]').waitFor()
      await field.fill('Keep this draft')
      fault = (k) => (k.endsWith(id(1)) ? { status: 503 } : null)
      await p.evaluate(() => {
        const now = Date.now()
        Date.now = () => now + 20000
        document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
      })
      await btn('Retry').waitFor()
      changes.set('/crm/admin/locations/' + id(1), { title: 'External change' })
      fault = null
      await btn('Retry').click()
      await btn('Retry').waitFor({ state: 'hidden' })
      assert.equal(await field.inputValue(), 'Keep this draft')
      assert.equal(writes.length, 0)
    })
  await check('Late save stays on new screen', async () => {
    fault = (_, method) => (method === 'PATCH' ? { delay: 1200 } : null)
    await go('/locations/' + id(1) + '/edit')
    await p.locator('input[value="Fixture 1"]').waitFor()
    await p.locator('input[name=title]').fill('Saved')
    await btn('Save').click()
    await p.locator('a[href="/courses"]').first().click()
    await edit.waitFor()
    await wait(1400)
    assert.equal(writes.length, 1)
    assert.equal(path(), '/courses')
  })
  await check('Directory save and membership', async () => {
    await go('/directory?page=2&state=live&city=lodz&q=Membership')
    const link = rows.first().getByLabel('Edit listing')
    await link.click()
    const name = p.locator('input[name=name]')
    await name.fill('Revised')
    await btn('Save changes').click()
    await p.getByRole('heading', { name: 'Revised' }).waitFor()
    await p.getByText('Back to results').click()
    await rows.first().getByText('Revised').waitFor()
    assert.equal(writes.length, 1)
    assert(writes[0].key.endsWith('/ext-51'))
    await link.click()
    await name.fill('Disappeared')
    await btn('Save changes').click()
    await p.getByRole('heading', { name: 'Disappeared' }).waitFor()
    await p.getByText('Back to results').click()
    await rows.first().getByText('Fixture 1', { exact: true }).waitFor()
    assert.equal(new URL(p.url()).searchParams.get('page'), null)
    assert.equal(writes.length, 2)
  })
  await check('Directory direct and reset', async () => {
    await go('/directory/ext-1')
    const input = p.locator('input[name=name]')
    await input.waitFor()
    assert(await input.isDisabled())
    assert.equal(await p.getByText('Back to results').count(), 0)
    await p.getByText('All listings', { exact: true }).first().click()
    const publicLink = rows.first().getByLabel('Open public page')
    await publicLink.waitFor()
    assert((await publicLink.getAttribute('href')).endsWith('/studio/fixture-1'))
    const search = p.getByPlaceholder(/Search name/)
    await search.fill('Absent')
    await p.getByText('No listings match.').waitFor()
    await search.clear()
    await publicLink.waitFor()
    await rows.nth(1).getByLabel('Edit listing').click()
    await input.fill('Dirty')
    p.once('dialog', (dialog) => dialog.dismiss())
    await p.getByText('All listings', { exact: true }).first().click()
    assert.equal(await input.inputValue(), 'Dirty')
    await btn('Discard').click()
    assert.equal(writes.length, 0)
  })
  await check('Studio catalogue and requests', async () => {
    await go('/studios')
    await rows
      .nth(1)
      .getByText(/Monthly/)
      .waitFor()
    await rows
      .nth(1)
      .getByText(/Sport fixture/)
      .waitFor()
    assert.equal(await rows.first().locator('td').nth(5).innerText(), '1')
    await rows.first().locator('button').first().click()
    await btn('Cancel').click()
    await go('/directory/cities')
    await rows.first().getByText('Łódź').click()
    await p.waitForURL(/city=lodz/)
    await go('/directory/removal-requests')
    await btn('Grant and suppress').click()
    await btn('Cancel').click()
    assert.equal(writes.length, 0)
  })
  const firstPartner = '/crm/admin/partners/' + partnerId(1)
  const firstUser = '/crm/admin/users/' + userId(1)
  const phone = p.locator('input[name=phone_number]')
  const accountPicker = p.getByRole('combobox').filter({ hasText: 'test1@example.com' })
  async function openPartner() {
    await go('/partners')
    await edit.click()
    await p.locator('input[value="Fixture 1"]').waitFor()
    assert.equal(await phone.inputValue(), record(1).phone_number)
  }
  await check('Reassign only, reject and retry', async () => {
    await openPartner()
    await accountPicker.click()
    await p.getByRole('option', { name: /test86@example.com/ }).click()
    await p.getByRole('status').filter({ hasText: 'reassign' }).waitFor()
    assert.equal(await phone.count(), 0)
    assert.equal(await p.locator('input[name=name]').count(), 0)
    fault = (key, m) => (key === firstPartner && m === 'PATCH' ? { status: 400 } : null)
    await btn('Save').click()
    await p
      .getByText(/Could not confirm/)
      .first()
      .waitFor()
    assert.equal(writes.length, 1)
    fault = null
    await btn('Save').click()
    await edit.waitFor()
    assert.equal(writes.length, 2)
    for (const w of writes) {
      assert.equal(w.key, firstPartner)
      assert.deepEqual(w.payload, { user_id: userId(86) })
    }
    // A slow refresh must never briefly reopen the previous account for editing.
    fault = (key, method) => (key === firstPartner && method === 'GET' ? { delay: 1500 } : null)
    await edit.click()
    await phone.waitFor()
    await p.locator('input[name=email]:not([value=""])').waitFor()
    assert.equal(await p.locator('input[name=email]').inputValue(), 'test86@example.com')
    assert.equal(await p.locator('input[name=name]').inputValue(), label(86))
    assert.equal(await phone.inputValue(), record(86).phone_number)
    assert.equal(
      await p.getByRole('switch', { name: 'Phone verified' }).getAttribute('aria-checked'),
      'false'
    )
  })
  await check('Partner partial save recovery', async () => {
    await openPartner()
    await phone.fill('+48555111222')
    await p.locator('input[name=password]').fill('SyntheticOnly42')
    await p.locator('input[name=name]').fill('Pending profile')
    assert(await accountPicker.isDisabled())
    fault = (key, m) => (key === firstPartner && m === 'PATCH' ? { status: 500 } : null)
    await btn('Save').click()
    await p.getByText(/Account updated, but/).waitFor()
    assert.equal(await p.locator('input[name=password]').inputValue(), '')
    assert.equal(await p.locator('input[name=name]').inputValue(), 'Pending profile')
    assert.equal(await phone.inputValue(), '+48555111222')
    fault = null
    await btn('Save').click()
    await edit.waitFor()
    assert.deepEqual(
      writes.map((w) => w.key),
      [firstUser, firstPartner, firstPartner]
    )
    assert.deepEqual(writes[2].payload, { name: 'Pending profile' })
  })
  await check('Studio-only instructor', async () => {
    await go('/instructors')
    await rows.nth(1).getByText('No direct partner').waitFor()
    await rows.nth(1).locator('a').first().click()
    await p.getByText('No direct partner').waitFor()
    await p.locator('input[name=name]').fill('Studio teacher')
    await btn('Save').click()
    await rows.nth(1).getByText('Studio teacher').waitFor()
    assert.equal(writes.length, 1)
    assert.equal(writes[0].key, '/crm/admin/instructors/' + rowId('instructors', 2))
    assert(!('partner_id' in writes[0].payload))
    await go('/instructors/new')
    await p.locator('input[name=name]').fill('New teacher')
    await btn('Save').click()
    await p.getByText('Partner ID is required').waitFor()
    assert.equal(writes.length, 1)
  })
  await check('Legacy account read', async () => {
    await go('/admin-users')
    await rows.nth(84).getByText('legacy-malformed').waitFor()
    await rows.nth(85).getByText('test86@example.com').waitFor()
    await rows.nth(84).locator('a').first().click()
    await p.locator('input[value="legacy-malformed"]').waitFor()
    await btn('Save').click()
    assert.equal(writes.length, 0)
  })
  await check('Partner account only', async () => {
    await go('/partners')
    await edit.click()
    await p.locator('input[value="Fixture 1"]').waitFor()
    await p.getByRole('switch', { name: 'Phone verified' }).click()
    await btn('Save').click()
    await edit.waitFor()
    assert.equal(writes.length, 1)
    assert.equal(writes[0].key, '/crm/admin/users/' + userId(1))
    assert.deepEqual(writes[0].payload, { phone_verified: false })
  })
  await check('Partner control and delayed exit', async () => {
    await go('/partners')
    await edit.waitFor()
    await p.locator('a[href="/courses"]').first().click()
    await edit.waitFor()
    await p.locator('a[href="/partners"]').first().click()
    await edit.waitFor()
    fault = (k) => (k.endsWith('/' + partnerId(1)) ? { status: 500, delay: 900 } : null)
    await edit.click()
    await p.waitForURL(/edit$/)
    await wait(180)
    await p.goBack()
    await wait(1100)
    await edit.waitFor()
    assert.equal(path(), '/partners')
    assert.equal(writes.length, 0)
  })
  for (const status of [500, 403]) {
    await check('Stale ' + status, async () => {
      await go('/locations')
      await edit.waitFor()
      const term = p.getByRole('searchbox')
      await term.fill('Fixture 1')
      await edit.click()
      await btn('Cancel').waitFor()
      await p.evaluate(() => {
        const now = Date.now()
        Date.now = () => now + 20000
      })
      fault = (k) => (k === '/crm/admin/locations' ? { status } : null)
      await btn('Cancel').click()
      await btn('Retry').waitFor()
      if (status === 500) {
        await p.getByText(/Showing stale data/).waitFor()
        assert(await edit.evaluate((e) => !!e.closest('[inert]')))
        assert.equal(await term.inputValue(), 'Fixture 1')
      } else assert.equal(await rows.locator('a').count(), 0)
      fault = null
      await btn('Retry').click()
      await btn('Retry').waitFor({ state: 'hidden' })
      await edit.waitFor()
      assert.equal(await term.inputValue(), 'Fixture 1')
    })
  }
  await check('Zoom 125%', async () => {
    for (const section of ['retreats', 'workshops', 'locations', 'partners']) {
      await go('/' + section)
      await edit.waitFor()
      await p.evaluate(() => {
        document.documentElement.style.zoom = '125%'
      })
      for (const width of [1440, 1280]) {
        await p.setViewportSize({ width, height: 900 })
        await wait(250)
        const box = await rows.nth(1).locator('button').last().boundingBox()
        assert(box.x > 0 && box.x + box.width <= width)
        assert((await p.locator('[data-state=expanded][data-slot=sidebar]').count()) > 0)
      }
    }
  })
  if (!baseline)
    await check('Axios deadline', async () => {
      fault = (k) => (k === '/crm/admin/instructors' ? { delay: 31000 } : null)
      await go('/instructors')
      await btn('Retry').waitFor({ timeout: 36000 })
      const elapsed = Date.now() - reads.find((t) => t.key === '/crm/admin/instructors').start
      assert(elapsed >= 29000)
      fault = null
      await btn('Retry').click()
      await rows.nth(84).waitFor()
      return elapsed
    })
  await p.close()
}
try {
  for (const mode of ['dev', 'prod']) {
    const options = {
      host: '127.0.0.1',
      port: (mode === 'dev' ? 5199 : 4199) + (baseline ? 1 : 0),
      strictPort: true,
    }
    const config = { root, server: options, preview: options, logLevel: 'error' }
    const server = mode === 'dev' ? await (await createServer(config)).listen() : await preview(config)
    try {
      await run(mode, 'http://127.0.0.1:' + options.port)
    } finally {
      await server.close()
    }
  }
} finally {
  await browser.close()
}
