// The platforms on the first screen. A platform becomes available by giving it
// a `guide`; it also needs its own content script (see facebook.content.ts).
import { siFacebook, siInstagram, siTiktok, siX, siYoutube } from 'simple-icons'
import { facebook } from '@/lib/guide/facebook'
import { instagram } from '@/lib/guide/instagram'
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
}

const brand = (name: string, { hex, path }: { hex: string; path: string }): Platform => ({
  name,
  color: `#${hex}`,
  icon: path
})

export const platforms: Platform[] = [
  { ...brand('Facebook', siFacebook), round: true, guide: facebook },
  { ...brand('Instagram', siInstagram), guide: instagram },
  { ...brand('YouTube', siYoutube), guide: youtube },
  { name: 'LinkedIn', color: '#0A66C2', letters: 'in' },
  brand('X', siX),
  brand('TikTok', siTiktok)
]
