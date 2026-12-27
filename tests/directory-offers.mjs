/** Run after pnpm build. All requests are intercepted, including the built static files. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname } from 'node:path'

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT || '@playwright/test'
)
const browser = await chromium.launch()
const origin = 'http://127.0.0.1:4123'
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('dialog', (d) => d.accept())
page.setDefaultTimeout(5000)
const branch = (external_id, eligible = true) => ({
  external_id,
  name: 'Yoga ' + external_id,
  city: 'Testowo',
  address: 'Droga 1',
  city_slug: 'testowo',
  categories: [],
  edited_fields: [],
  state: 'live',
  offer_eligible: eligible,
})
const calls = []
let savedLocation
const goodAddress = 'Droga 1, 00-123 Testowo, Poland'
const badAddress = 'Droga 1, Elsewhere, Poland'
const point = { latitude: 51.123, longitude: 19.456 }
const venueDetails = {
  address_line1: 'Droga 1',
  city: 'Testowo',
  postal_code: '00-123',
  country: 'Poland',
  country_code: 'PL',
  state_province: 'Mazowieckie',
}
const photoCalls = []
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const library = [
  { name: 'Group class', category: 'course', workshop: true },
  { name: 'Quiet pause', category: 'course', workshop: true },
  { name: 'Breathing', category: 'retreat', workshop: true },
  { name: 'Sunset', category: 'retreat' },
  { name: 'Balance', category: 'course', inspect: true },
].map((item, i) => ({
  id: String(i + 1),
  inspect: false,
  workshop: false,
  pick: i === 0,
  ...item,
}))
let libraryOffline = true
let wrongBytes = true
let webps
let expectedGallery
let resizedSource
let releaseSunset
const sunsetReady = new Promise((resolve) => {
  releaseSunset = resolve
})
const sessions = [
  { start_time: '2099-01-03T11:00:00Z', end_time: '2099-01-03T12:00:00Z' },
  { start_time: '2099-01-02T10:00:00Z', end_time: '2099-01-02T11:00:00Z' },
]
const program = [
  { description: 'Balance practice' },
  { description: 'Breath work' },
]
let submitted
let lost = false
await page
  .context()
  .addCookies([
    { url: origin, name: 'wy_crm_access_token', value: '"fixture"' },
  ])
await page.route('**/*', async (route) => {
  const req = route.request()
  const url = new URL(req.url())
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
  if (
    url.hostname !== 'localhost' ||
    (!path.startsWith('/crm/') && !path.startsWith('/places/'))
  )
    return route.abort()
  const respond = (json, status = 200) =>
    route.fulfill({
      json,
      status,
      headers: { 'access-control-allow-origin': origin },
    })
  if (path === '/places/address') {
    assert.ok(url.searchParams.get('q').includes('Droga'))
    return respond([
      { place_id: 'missing', description: badAddress },
      { place_id: 'selected', description: goodAddress },
    ])
  }
  if (path === '/places/details') {
    assert.equal(url.searchParams.get('include_address'), 'true')
    const place_id = url.searchParams.get('place_id')
    return respond({
      place_id,
      address: venueDetails,
      ...(place_id === 'selected' ? point : {}),
    })
  }
  if (path === '/crm/admin/partners')
    return respond([{ id: 'partner', user_name: 'Local partner' }])
  if (path === '/crm/admin/locations' && req.method() === 'GET')
    return respond(savedLocation ? [savedLocation] : [])
  if (path.startsWith('/crm/admin/locations')) {
    if (['POST', 'PATCH'].includes(req.method())) {
      savedLocation = { ...req.postDataJSON(), id: 'venue' }
    }
    return respond(savedLocation)
  }
  if (path.endsWith('/me'))
    return respond({
      id: 'actor',
      email: 'actor@example.test',
      role: 'SUPERADMIN',
    })
  if (path.endsWith('/cities'))
    return respond([{ slug: 'testowo', name: 'Testowo', listings: 51 }])
  if (path.endsWith('/categories')) return respond([{name:'Hatha',kind:'yoga_style',slug:'hatha',publishable:true}])
  if (path.endsWith('/listings/check')) {
    const data=req.postDataJSON()
    assert.equal(data.address,null)
    return respond({slug:'joga-solo',external_id:'new',matches:data.name==='Yoga A'?[{name:'Yoga A',external_id:'A',reason:'name'}]:[]})
  }
  if(path.endsWith('/listings') && req.method()==='POST'){
    assert.equal(req.postDataJSON().name,'Joga Solo')
    return respond(branch('new'))
  }
  if(path.endsWith('/listings/new')) return respond({...branch('new'),pricing:[],pending_removal_requests:0})
  if (path.endsWith('/listings')) {
    const items =
      Number(url.searchParams.get('offset')) === 0
        ? [branch('A'), branch('B', false), branch('C')]
        : [branch('D')]
    return respond({ items, total: 4, limit: 50 })
  }
  if (path.endsWith('/options')) return respond({ teachers: [], venues: [] })
  if (path.includes('/offer-photos')) {
    assert.equal(await req.headerValue('authorization'), 'Bearer fixture')
    photoCalls.push(path)
    if (libraryOffline) return respond({}, 503)
    if (path.endsWith('/offer-photos')) return respond(library)
    if (path.endsWith('/4/full')) await sunsetReady
    const id = Number(path.split('/').at(-2))
    const wrong = wrongBytes && path.endsWith('/2/full')
    return route.fulfill({
      body: webps[wrong ? 0 : id - 1],
      contentType: 'image/webp',
      headers: { 'access-control-allow-origin': origin },
    })
  }
  const published = {
    id: 'event',
    title: 'Published edition',
    path: '/wydarzenia/second',
    kind: 'workshop',
    revision: 'one',
    public: true,
  }
  if (path.endsWith('/offers')) return respond(submitted ? [published] : [])
  if (path.endsWith('/offers/event'))
    return respond({
      event_id: published.id,
      revision: published.revision,
      venue: {
        id: 'existing',
        title: 'Yoga A',
        ...venueDetails,
        ...point,
        google_place_id: 'selected',
      },
      facts: {
        is_onsite: true,
        kind: 'workshop',
        title: published.title,
        occurrences: sessions,
        program,
      },
      teacher: { name: 'Teacher' },
      gallery: Array.from({ length: 29 }, (_, i) => ({
        id: 'saved-' + i,
        digest: expectedGallery[i] ?? sha('saved-' + i),
      })),
    })
  if (path.includes('/status/')) return respond(published)
  if (path.endsWith('/find')) {
    calls.push(path.split('/').at(-3))
    if (path.includes('/C/')) return respond({}, 502)
    if (path.includes('/D/')) return respond({ items: [], partial: false })
    return respond({
      partial: false,
      items: [1, 2].map((n) => ({
        title: 'Edition ' + n,
        url: 'https://example.test/editions',
        quote: 'Original',
        kind: 'workshop',
        group: 'upcoming',
      })),
    })
  }
  if (path.endsWith('/extract')) return respond('First. Second.')
  if (path.endsWith('/prepare')) {
    assert.equal(req.postDataJSON().passage, 'Second.')
    return respond({
      values: {
        title: 'Second',
        occurrences: sessions,
        program: [
          { description: '' },
          program[1],
          { description: 'Extra topic' },
          { description: 'Unconfirmed topic' },
        ],
      },
    })
  }
  if (path.endsWith('/preview') || path.endsWith('/publish')) {
    const form = await new Response(req.postDataBuffer(), {
      headers: { 'Content-Type': req.headers()['content-type'] },
    }).formData()
    const { facts, gallery, venue } = JSON.parse(form.get('data'))
    assert.deepEqual(venue, {
      ...venueDetails,
      ...point,
      google_place_id: 'selected',
      title: 'Yoga A',
    })
    assert.deepEqual(
      gallery,
      expectedGallery.map((digest, i) =>
        i === 3 ? { digest, source_digest: resizedSource } : { digest }
      )
    )
    assert.deepEqual(
      await Promise.all(
        form
          .getAll('files')
          .map(async (file) => sha(Buffer.from(await file.arrayBuffer())))
      ),
      expectedGallery
    )
    assert.deepEqual(facts.occurrences, sessions)
    assert.deepEqual(facts.program, program)
    if (path.endsWith('/publish')) {
      assert.equal(form.get('token'), 'ok')
      submitted = (submitted ?? 0) + 1
      lost = true
      return route.abort()
    }
    return respond({
      view: {
        venue,
        data: {
          facts: {
            ...facts,
            occurrences: sessions.toReversed(),
            program: program.toReversed(),
          },
        },
        start: '2099-01-02T10:00:00Z',
        teacher: { name: 'Teacher' },
      },
      related: [],
      token: 'ok',
    })
  }
  return respond([])
})
const button = (name) => page.getByRole('button', { name, exact: true })
const label = (name) => page.getByLabel(name, { exact: true })
const pin = page.getByRole('link', { name: /Check map pin/ })
try {
  await page.goto(origin + '/locations/new')
  await page.getByText('Select partner', { exact: true }).click()
  await page.getByRole('option', { name: /Local partner/ }).click()
  await label('title').fill('Studio')
  await label('Search with Google Maps').fill('Droga 1')
  await button(goodAddress).click()
  await pin.waitFor()
  await button('Save').click()
  await page.waitForURL(origin + '/locations')
  assert.equal(savedLocation.partner_id, 'partner')
  assert.equal(savedLocation.latitude, point.latitude)
  assert.equal(savedLocation.longitude, point.longitude)
  assert.equal(savedLocation.google_place_id, 'selected')
  await page.goto(origin + '/locations/venue/edit')
  await pin.waitFor()
  assert.equal(await label('postal code').inputValue(), '00-123')
  await label('address line1').fill('Droga 2')
  assert.equal(await pin.count(), 0)
  assert.equal(await label('google place id').inputValue(), '')
  await button('Save').click()
  await page.getByText(/enter a valid latitude/).waitFor()
  await button('Find address').click()
  await button(goodAddress).click()
  await pin.waitFor()
  await label('title').fill('New studio')
  await button('Save').click()
  await page.waitForURL(origin + '/locations')
  assert.equal(savedLocation.title, 'New studio')
  assert.equal(savedLocation.latitude, point.latitude)
  assert.equal(savedLocation.longitude, point.longitude)
  assert.equal(savedLocation.google_place_id, 'selected')
  await page.goto(origin + '/directory?city=testowo')
  await button('Add organizer').click()
  const organizer=page.getByRole('dialog')
  await organizer.locator('select[name=category]').selectOption({label:'Hatha'})
  for (const [k,v] of Object.entries({name:'Yoga A',city:'Łódź',description:'Codzienna praktyka hatha jogi.',website:'https://example.org'})) await organizer.locator('[name='+k+']').fill(v)
  await button('Check directory').click()
  await organizer.getByText(/Possible matches/).waitFor()
  assert.equal(await button('Publish organizer').count(),0)
  await organizer.locator('[name=name]').fill('Joga Solo')
  await button('Check directory').click()
  await button('Publish organizer').click()
  await page.waitForURL(origin+'/directory/new')
  await page.goto(origin+'/directory?city=testowo')
  await button('Find offers').first().waitFor()
  assert.equal(await button('Find offers').nth(1).isDisabled(), true)
  assert.deepEqual(calls, [])
  await button('Find offers').first().press('Enter')
  await button('Select edition').nth(1).click()
  await button('Read page').click()
  const source = page.getByLabel(/One edition only/)
  await page.waitForFunction(
    () => document.querySelector('textarea')?.value === 'First. Second.'
  )
  await source.evaluate((el) => el.setSelectionRange(7, 14))
  await button('Keep selection').click()
  await page.getByLabel(/I checked/).check()
  await button('Prepare').click()
  await label('Title').fill('Revised')
  assert.equal(await label('Session start').count(), 2)
  const descriptions = page.getByRole('textbox', {
    name: 'Program description',
    exact: true,
  })
  assert.equal(await descriptions.count(), 2)
  assert.equal(await descriptions.first().inputValue(), '')
  assert.equal(await descriptions.last().inputValue(), 'Breath work')
  await page.getByText('Extra topic', { exact: true }).waitFor()
  await button('Add session for description').first().click()
  assert.equal(await descriptions.last().inputValue(), 'Extra topic')
  await button('Remove session').last().click()
  await page.getByText('Unconfirmed topic', { exact: true }).waitFor()
  await button('Remove extra description').click()
  await button('Add session').click()
  assert.equal(await descriptions.count(), 3)
  assert.equal(await descriptions.last().inputValue(), '')
  await button('Remove session').last().click()
  assert.equal(await label('Street and number').inputValue(), 'Droga 1')
  await button('Find address').click()
  await button(goodAddress).waitFor()
  assert.equal(await pin.count(), 0)
  await button(badAddress).click()
  await page.getByText(/Could not locate/).waitFor()
  assert.equal(await pin.count(), 0)
  await button(goodAddress).click()
  await pin.waitFor()
  assert.equal(await label('Postal code').inputValue(), '00-123')
  assert.equal(await label('Region / province').inputValue(), 'Mazowieckie')
  await label('Region / province').fill('Bali')
  assert.equal(await pin.count(), 1)
  await label('Country code').fill('ID')
  assert.equal(await label('Region / province').inputValue(), '')
  await label('City').fill('Another city')
  assert.equal(await pin.count(), 0)
  await page.getByText(/coordinates before preview/).waitFor()
  await button('Find address').click()
  await button(goodAddress).click()
  await pin.waitFor()
  await button('Close').first().click()
  await button('Resume editor').click()
  await pin.waitFor()
  assert.equal(await label('Title').inputValue(), 'Revised')
  await label('Instructor name').fill('Teacher')
  assert.deepEqual(photoCalls, [])
  assert.equal(await button('Browse photo library').count(), 1)
  assert.equal(
    await page.getByText('Source photo review and illustrations').count(),
    0
  )
  await button('Browse photo library').click()
  await page.getByText(/library is unavailable/).waitFor()
  await page.keyboard.press('Escape')
  const beforeUploads = photoCalls.length
  libraryOffline = false
  const pictures = await page.evaluate(() =>
    Array.from({ length: 5 }, (_, i) => {
      const canvas = document.createElement('canvas')
      if (i === 1 || i === 2) {
        canvas.width = 4000
        canvas.height = 3000
      }
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'rgb(' + i * 40 + ',3,0)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      return canvas
        .toDataURL(i === 2 ? 'image/jpeg' : 'image/png')
        .split(',')[1]
    })
  )
  const files = pictures.map((value, i) => ({
    name: i === 2 ? '2.jpg' : i + '.png',
    mimeType: i === 2 ? 'image/jpeg' : 'image/png',
    buffer: Buffer.from(value, 'base64'),
  }))
  const input = page.locator('input[multiple]').first()
  const animation = Buffer.from(files[0].buffer)
  animation.write('acTL', 37) // replace the chunk type following IHDR
  await input.setInputFiles([{ ...files[0], buffer: animation }])
  await page.getByText(/Choose a still JPG/).waitFor()
  await input.setInputFiles(files.slice(0, 4))
  await page.getByText(/Gallery · 4/).waitFor()
  const resized = await page
    .getByRole('img', { name: '2.webp' })
    .evaluate(async (img) => {
      await img.decode()
      const { naturalWidth: width, naturalHeight: height } = img
      const bytes = await (await fetch(img.src)).arrayBuffer()
      return { width, height, bytes: Array.from(new Uint8Array(bytes)) }
    })
  assert.ok(
    resized.width >= 1400 && resized.width * resized.height <= 1_600_000
  )
  resizedSource = sha(files[2].buffer)
  assert.ok(await button('Preview').isDisabled())
  await input.setInputFiles([files[0]])
  await page.getByText('Duplicate photo.').waitFor()
  await page.getByText('Choose from prepared files').click()
  await label('Review prepared files').setInputFiles([files[0], files[4]])
  await button('Add to gallery').click()
  assert.equal(await button('In gallery').count(), 2)
  await page.getByText(/Gallery · 5/).waitFor()
  await button('Make cover').last().click()
  webps = (
    await page.evaluate(() =>
      Array.from({ length: 5 }, (_, i) => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = 'rgb(0,' + i * 40 + ',100)'
        ctx.fillRect(0, 0, 100, 100)
        return canvas.toDataURL('image/webp').split(',')[1]
      })
    )
  ).map((value) => Buffer.from(value, 'base64'))
  library.forEach((item, i) => {
    item.digest = sha(webps[i])
    item.source_digest = sha(
      item.name === 'Sunset' ? files[1].buffer : 'source-' + i
    )
  })
  await input.setInputFiles([
    { name: 'different-name.webp', mimeType: 'image/webp', buffer: webps[0] },
  ])
  await page.getByText(/Gallery · 6/).waitFor()
  assert.equal(photoCalls.length, beforeUploads)
  await button('Browse photo library').click()
  await button('For this workshop').waitFor()
  assert.ok(await button('In gallery Group class').isDisabled())
  assert.equal(await button('Check pose Balance').count(), 0)
  assert.equal(await button('Select Sunset').count(), 0)
  await page.locator('img[alt="Breathing"]').waitFor()
  assert.ok(photoCalls.some((path) => path.endsWith('/3/thumb')))
  await button('Retreats').click()
  assert.ok(await button('In gallery Sunset').isDisabled())
  await button('For this workshop').click()
  await button('Select Breathing').click()
  await button('Select Quiet pause').click()
  assert.ok(!photoCalls.some((path) => path.endsWith('/full')))
  await button('Add 2 to gallery').click()
  await page.getByText(/Your gallery is unchanged/).waitFor()
  wrongBytes = false
  await button('Add 2 to gallery').click()
  await page.getByText(/Gallery · 8/).waitFor()
  await input.setInputFiles([
    { name: 'copy.webp', mimeType: 'image/webp', buffer: webps[2] },
  ])
  await page.getByText('Duplicate photo.').waitFor()
  await button('Replace from library').nth(2).click()
  await button('Courses').click()
  await button('Check pose Balance').click()
  await button('Pose checked · Select').click()
  await button('Replace photo').click()
  await page.getByRole('img', { name: 'Balance.webp' }).waitFor()
  expectedGallery = [
    files[4].buffer,
    files[0].buffer,
    webps[4],
    Buffer.from(resized.bytes),
    files[3].buffer,
    webps[0],
    webps[2],
    webps[1],
  ].map(sha)
  await page.getByLabel(/I verified/).check()
  assert.ok(await button('Preview').isDisabled())
  await descriptions.first().fill('Balance practice')
  await page.getByLabel(/I verified/).check()
  await button('Preview').click()
  await button('Publish this edition').waitFor()
  assert.match(
    await page
      .locator('article')
      .getByRole('link', { name: /Check map pin/ })
      .getAttribute('href'),
    /query=51.123,19.456$/
  )
  const previewRows = page.locator('article ol > li')
  assert.match(
    await previewRows.first().innerText(),
    /2099-01-02 10:00[\s\S]*Breath work/
  )
  assert.match(
    await previewRows.last().innerText(),
    /2099-01-03 11:00[\s\S]*Balance practice/
  )
  assert.equal(submitted, undefined)
  await label('Title').fill('Adjusted')
  assert.equal(await button('Publish this edition').count(), 0)
  await page.getByLabel(/I verified/).check()
  await button('Preview').click()
  await button('Publish this edition').click()
  await button('Check publication status').click()
  assert.ok(lost)
  await page.getByText('Published edition', { exact: false }).first().waitFor()
  assert.equal(submitted, 1)
  await button('Edit offer').click()
  await pin.waitFor()
  await page.getByText('Enter coordinates manually').click()
  await label('Latitude, longitude').fill('140, 1')
  assert.ok(await button('Apply coordinates').isDisabled())
  await label('Latitude, longitude').fill('0, -10.5')
  await button('Apply coordinates').click()
  assert.match(await pin.getAttribute('href'), /query=0,-10.5$/)
  assert.equal(await label('Street and number').inputValue(), 'Droga 1')
  await button('Find address').click()
  await button(goodAddress).click()
  await page.getByRole('link', { name: /Check map pin.*51.123/ }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await button('Browse photo library').click()
  await button('In gallery Breathing').waitFor()
  assert.ok(await button('In gallery Breathing').isDisabled())
  await button('Retreats').click()
  await button('Select Sunset').click()
  const request = page.waitForRequest(/offer-photos\/4\/full$/)
  await button('Add 1 to gallery').click()
  await request
  await button('Cancel').click()
  releaseSunset()
  await button('Browse photo library').click()
  await button('Retreats').click()
  await button('Preview Sunset').click()
  await button('Select photo').click()
  await page.getByText('1 of 1 selected').waitFor()
  await button('Add 1 to gallery').click()
  await page.getByText(/Gallery · 30/).waitFor()
  assert.ok(await button('Browse photo library').isDisabled())
  assert.ok(await button('Replace from library').first().isEnabled())
  const beforeSearch = photoCalls.length
  await page.reload()
  await button('Find offers').first().waitFor()
  assert.equal(await button('Select edition').count(), 0)
  assert.deepEqual(calls, ['A'])
  await button('Find offers in city').click()
  await page.getByText(/Search finished.*3 \/ 3 branches/).waitFor()
  assert.deepEqual(calls, ['A', 'A', 'C', 'D'])
  assert.equal(await page.getByText(/Previous results retained/).count(), 0)
  await button('Find offers').nth(2).click()
  await page
    .getByText(/Search failed/)
    .first()
    .waitFor()
  assert.deepEqual(calls, ['A', 'A', 'C', 'D', 'C'])
  assert.equal(photoCalls.length, beforeSearch)
  assert.deepEqual(errors, [])
} catch (error) {
  process.stderr.write(
    JSON.stringify(errors) +
      (await page.locator('body').innerText()).slice(-900)
  )
  throw error
} finally {
  await browser.close()
}
