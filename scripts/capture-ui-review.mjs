/**
 * Capture full-page desktop + mobile screenshots for UI review.
 */
import { mkdirSync, existsSync } from 'fs'
import { resolve, dirname, join } from 'path'
import { fileURLToPath } from 'url'
import puppeteer from 'puppeteer'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(__dirname, '..', 'ui-review-screenshots')
const base = process.env.MAZAD_URL || 'http://127.0.0.1:3000'

const routes = [
  { path: '/', name: '01-home' },
  { path: '/auctions', name: '02-auctions' },
  { path: '/auctions/a-live-1', name: '03-auction-detail' },
  { path: '/submit-vehicle', name: '04-submit-vehicle' },
  { path: '/wallet', name: '05-wallet' },
  { path: '/how-it-works', name: '06-how-it-works' },
  { path: '/services', name: '07-services' },
  { path: '/about', name: '08-about' },
  { path: '/contact', name: '09-contact' },
  { path: '/login', name: '10-login' },
  { path: '/register', name: '11-register' },
  { path: '/profile', name: '12-profile' },
  { path: '/my-bids', name: '13-my-bids' },
  { path: '/my-vehicles', name: '14-my-vehicles' },
  { path: '/favorites', name: '15-favorites' },
  { path: '/notifications', name: '16-notifications' },
  { path: '/help', name: '17-help' },
  { path: '/terms', name: '18-terms' },
  { path: '/privacy', name: '19-privacy' },
  { path: '/dashboard', name: '20-dashboard' },
  { path: '/dashboard/vehicles', name: '21-dashboard-vehicles' },
  { path: '/dashboard/auctions', name: '22-dashboard-auctions' },
  { path: '/admin', name: '23-admin' },
  { path: '/admin/auctions', name: '24-admin-auctions' },
  { path: '/admin/vehicles', name: '25-admin-vehicles' },
  { path: '/admin/users', name: '26-admin-users' },
  { path: '/admin/wallet', name: '27-admin-wallet' },
  { path: '/admin/settings', name: '28-admin-settings' },
]

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]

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

mkdirSync(join(outDir, 'desktop'), { recursive: true })
mkdirSync(join(outDir, 'mobile'), { recursive: true })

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

    for (const route of routes) {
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
