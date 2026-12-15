// Read-only check against a local site. Pass +/expected and -/removed URL paths.
import assert from 'node:assert/strict'

const paths = process.argv.slice(2)
assert(paths.length > 0 && paths.every((path) => /^[+-]\//.test(path)))
const port = Number(process.env.M2_WEB_PORT || 49122)
const response = await fetch('http://127.0.0.1:' + port + '/sitemap.xml', { redirect: 'error' })
assert.equal(response.status, 200)
const xml = await response.text()
const urls = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname))
assert(urls.size > 0, 'Empty sitemap')
for (const path of paths) {
  assert.equal(urls.has(path.slice(1)), path.startsWith('+'), path)
}
console.log('PASS sitemap', paths.length, 'paths')
