/**
 * Capture full-page desktop + tablet + mobile screenshots for UI review.
 */
import { mkdirSync } from 'fs'
import { resolve, dirname, join } from 'path'
import { fileURLToPath } from 'url'
import puppeteer from 'puppeteer'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(__dirname, '..', 'ui-review-screenshots')
const base = process.env.MAZAD_URL || 'http://127.0.0.1:3000'

const routes = [
  { path: '/', name: '01-home' },
  { path: '/auctions', name: '02-auctions' },
  { path: '/vehicles/demo-vehicle-001', name: '03-vehicle-details' },
  { path: '/auctions/demo-auction-001?showcase=1', name: '04-live-auction' },
  { path: '/how-it-works', name: '05-how-it-works' },
  { path: '/about', name: '06-about' },
  { path: '/terms', name: '07-terms' },
  { path: '/privacy', name: '08-privacy' },
  { path: '/submit-vehicle', name: '09-seller-entry' },
  { path: '/notifications', name: '10-notifications' },
  { path: '/profile', name: '11-profile' },
]

const allViewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'mobile', width: 390, height: 844 },
]
const requestedViewport = process.env.MAZAD_VIEWPORT
const viewports = requestedViewport
  ? allViewports.filter((viewport) => viewport.name === requestedViewport)
  : allViewports
const requestedRoute = process.env.MAZAD_ROUTE
const selectedRoutes = requestedRoute
  ? routes.filter((route) => route.name === requestedRoute)
  : routes

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 404) return true
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`Server not ready: ${url}`)
}

for (const viewport of viewports) mkdirSync(join(outDir, viewport.name), { recursive: true })

await waitForServer(base)
console.log('Server OK', base)

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--font-render-hinting=none'],
})

try {
  for (const vp of viewports) {
    const page = await browser.newPage()
    await page.setViewport({
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 1,
      isMobile: vp.name === 'mobile',
      hasTouch: vp.name === 'mobile',
    })

    for (const route of selectedRoutes) {
      const url = `${base}${route.path}`
      console.log(`[${vp.name}] ${route.path}`)
      try {
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
        await new Promise((r) => setTimeout(r, 400))
        const file = join(outDir, vp.name, `${route.name}.png`)
        await page.screenshot({ path: file, fullPage: true })
      } catch (e) {
        console.error('FAIL', route.path, e.message)
      }
    }
    await page.close()
  }
} finally {
  await browser.close()
}

console.log('Screenshots saved to', outDir)
