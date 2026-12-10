// The platforms on the first screen. A platform becomes available by giving it
// a `guide`; it also needs its own content script (see facebook.content.ts).
import { siFacebook, siInstagram, siThreads, siTiktok, siX, siYoutube } from 'simple-icons'
import { facebook } from '@/lib/guide/facebook'
import { linkedin } from '@/lib/guide/linkedin'
import { threads } from '@/lib/guide/threads'
import { tiktok } from '@/lib/guide/tiktok'
import { x } from '@/lib/guide/x'
import { youtube } from '@/lib/guide/youtube'
import type { PlatformGuide } from '@/lib/guide/types'

export interface Platform {
  name: string
  color: string
  /** SVG path on a 24x24 canvas; without one, `letters` is shown. */
  icon?: string
  letters?: string
  /** The icon is itself a circle, so it fills the badge without a background. */
  round?: boolean
  guide?: PlatformGuide
  /** No guide of its own: it uses another platform's keys (Instagram uses Facebook's). */
  via?: PlatformGuide
  /** Its guide works on the app of this platform, which must be connected first (Threads). */
  needs?: PlatformGuide
}

const brand = (name: string, { hex, path }: { hex: string; path: string }): Platform => ({
  name,
  color: `#${hex}`,
  icon: path
})

export const platforms: Platform[] = [
  { ...brand('Facebook', siFacebook), round: true, guide: facebook },
  // Instagram connects through the Facebook app. The separate "standalone" guide is kept in
  // lib/guide/instagram.ts but is not offered (owner's decision, 2026-12-09).
  { ...brand('Instagram', siInstagram), via: facebook },
  // Its own keys, inside the Facebook app: normally collected by the Facebook guide.
  { ...brand('Threads', siThreads), guide: threads, needs: facebook },
  { ...brand('YouTube', siYoutube), guide: youtube },
  { name: 'LinkedIn Personal', color: '#0A66C2', letters: 'in', guide: linkedin },
  { ...brand('X', siX), guide: x },
  // The personal connection; TikTok Business is not built.
  { ...brand('TikTok', siTiktok), guide: tiktok }
]
