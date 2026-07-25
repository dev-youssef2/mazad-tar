import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'

const root = join(process.cwd(), 'src', 'app')

const publicPages = {
  about: 'aboutTitle',
  contact: 'contactTitle',
  login: 'loginTitle',
  register: 'registerTitle',
  profile: 'profileTitle',
  'my-bids': 'myBidsTitle',
  'my-vehicles': 'myVehiclesTitle',
  favorites: 'favoritesTitle',
  notifications: 'notificationsTitle',
  services: 'servicesTitle',
  help: 'helpTitle',
  terms: 'termsTitle',
  privacy: 'privacyTitle',
}

for (const [slug, key] of Object.entries(publicPages)) {
  const dir = join(root, '(public)', slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'page.tsx'),
    `"use client";

import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { useLocale } from "@/i18n/context";

export default function Page() {
  const { dict } = useLocale();
  return (
    <PlaceholderPage
      title={dict.pages.${key}}
      description={dict.common.comingSoon}
    />
  );
}
`,
  )
}

const adminPages = {
  '': 'adminTitle',
  auctions: 'adminTitle',
  vehicles: 'adminTitle',
  users: 'adminTitle',
  wallet: 'adminTitle',
  settings: 'adminTitle',
}

for (const [slug, key] of Object.entries(adminPages)) {
  const dir = join(root, '(admin)', 'admin', slug)
  mkdirSync(dir, { recursive: true })
  const titleExtra =
    slug === ''
      ? ''
      : ` + " — " + ${JSON.stringify(slug)}`
  writeFileSync(
    join(dir, 'page.tsx'),
    `"use client";

import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { useLocale } from "@/i18n/context";

export default function Page() {
  const { dict } = useLocale();
  return (
    <PlaceholderPage
      title={dict.pages.${key}${titleExtra}}
      description={dict.common.comingSoon}
    />
  );
}
`,
  )
}

const dashPages = {
  '': 'dashboardTitle',
  vehicles: 'myVehiclesTitle',
  auctions: 'auctionsTitle',
}

for (const [slug, key] of Object.entries(dashPages)) {
  const dir = join(root, '(dashboard)', 'dashboard', slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'page.tsx'),
    `"use client";

import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { useLocale } from "@/i18n/context";

export default function Page() {
  const { dict } = useLocale();
  return (
    <PlaceholderPage
      title={dict.pages.${key}}
      description={dict.common.comingSoon}
    />
  );
}
`,
  )
}

console.log('placeholder pages written')
