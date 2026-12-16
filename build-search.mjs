import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const out = path.join(root, 'dist-search')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const production = process.env.CONTEXT === 'production'
const temporary = 'https://majangdongsacheon.netlify.app'
const domain = production ? (process.env.MAJANG_ORIGIN || '').trim().replace(/\/$/, '') : ''
const indexed = production && process.env.MAJANG_SEARCH_OPEN === '1'
if (domain) {
  assert(/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)
    && new URL(domain).origin === domain
    && !/(?:\/\/|\.)(?:netlify\.app|chatgpt\.site|arvosacheon\.com)$/.test(domain),
    'MAJANG_ORIGIN must be the restaurant’s own HTTPS origin')
}
assert(!indexed || domain, 'Connect the restaurant domain and set MAJANG_ORIGIN before enabling search')

let html = read('index.html')
let headers = read('_headers')
const guard = '<meta name="robots" content="noindex,nofollow,noarchive">'
assert.equal(html.split(guard).length, 2)
assert(/X-Robots-Tag:\s*noindex/i.test(headers))
assert(!/photo-tools|data-guide=|guide\.js|\.\.\/ARVO\/|chatgpt\.site/.test(html))
const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), m=>m[1]))
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert(ids.has(id), 'Missing target #' + id)

const origin = domain || temporary
if (production) {
  const metadata = [
    indexed ? '<meta name="robots" content="index,follow">' : guard,
    '<meta property="og:url" content="' + origin + '/">',
    '<meta property="og:image" content="' + origin + '/assets/table.webp">'
  ]
  if (indexed) {
    metadata.push('<link rel="canonical" href="' + origin + '/">')
    headers = headers.split('\n').filter(line=>!/^\s*X-Robots-Tag:/i.test(line)).join('\n')
  }
  html = html.replace(guard, metadata.join('\n  '))
  html = html.replace(/(<script type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g,
    (_, open, source, close) => {
      const data = JSON.parse(source, (key, val) =>
        key === '@id' && ['#restaurant', '#page'].includes(val) ? origin + '/' + val : val)
      if (data['@type'] === 'Restaurant') data.image = data.image.map(p=>new URL(p, origin).href)
      if (['Restaurant', 'WebPage'].includes(data['@type'])) data.url = origin + '/'
      return open + JSON.stringify(data, null, 2).replaceAll('</', '<\\/') + close
    })
}

// Only the guest page and its dependencies are served.
const files = new Set(['app.js', 'review-helper.js', 'prompt-wheel.js', 'style.css', 'place.css', 'assets/NOTO-CJK-LICENSE.txt'])
const sources = [html, ...[...files].map(read)].join('\n')
for (const [file] of sources.matchAll(/assets\/[a-zA-Z0-9_./-]+/g)) {
  assert(!file.includes('..') && /\.(?:woff|webp|svg)$/.test(file))
  files.add(file)
}
for (const file of fs.readdirSync(root)) {
  if (/^(?:naver[a-f0-9]+\.html|google[a-f0-9]+\.html|BingSiteAuth\.xml)$/i.test(file)) files.add(file)
}
for (const file of files) assert(fs.statSync(path.join(root,file)).isFile(), 'Missing ' + file)
fs.rmSync(out, {recursive:true, force:true})
fs.mkdirSync(out)
const emit = (name, text) => fs.writeFileSync(path.join(out,name), text)
for (const file of files) {
  fs.mkdirSync(path.dirname(path.join(out,file)), {recursive:true})
  fs.copyFileSync(path.join(root,file), path.join(out,file))
}
emit('index.html', html)
emit('_headers', headers)
// The production noindex response must remain readable to crawlers.
emit('robots.txt', production
  ? 'User-agent: *\nAllow: /\n' + (indexed ? 'Sitemap: ' + origin + '/sitemap.xml\n' : '')
  : read('robots.txt'))
if (indexed) {
  emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + origin + '/</loc></url></urlset>\n')
  emit('_redirects', temporary + '/* ' + origin + '/:splat 301!\n')
}
console.log('Majangdong visitor build — ' + files.size + ' dependencies — ' + (indexed ? 'index' : 'noindex'))
