import { useEffect, useState } from 'react'
import { PlatformPicker } from '@/components/platform-picker'
import { PlatformView } from '@/components/platform-view'
import { ViaView } from '@/components/via-view'
import { Button } from '@/components/ui/button'
import { config } from '@/lib/config'
import { platforms, type Platform } from '@/lib/platforms'
import { removeExpiredKeys } from '@/lib/saved-keys'

function App() {
  const [current, setCurrent] = useState<Platform>()
  // Opened guides stay mounted, so keys already found are not lost on "Back".
  const [opened, setOpened] = useState<string[]>([])

  useEffect(() => void removeExpiredKeys(), [])

  const forget = (name: string) => {
    setOpened((old) => old.filter((n) => n !== name))
    setCurrent(undefined)
  }

  const pick = (platform: Platform) => {
    setCurrent(platform)
    setOpened((old) => (old.includes(platform.name) ? old : [...old, platform.name]))
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {current ? (
        <header className="flex items-center gap-3 border-b px-4 py-3">
          <img src="/icon/48.png" alt="" className="size-8" />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold">{config.appName}</h1>
            <p className="text-sm text-muted-foreground">{current.name} setup guide</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setCurrent(undefined)}>
            All platforms
          </Button>
        </header>
      ) : (
        <PlatformPicker onPick={pick} />
      )}

      {current?.via && (
        <ViaView
          platform={current.name}
          source={current.via}
          onOpenSource={() => {
            const source = platforms.find((p) => p.guide === current.via)
            if (source) pick(source)
          }}
        />
      )}

      {platforms.map(
        (platform) =>
          platform.guide &&
          opened.includes(platform.name) && (
            <PlatformView
              key={platform.name}
              guide={platform.guide}
              active={current === platform}
              needs={platform.needs}
              onOpenNeeded={() => {
                const needed = platforms.find((p) => p.guide === platform.needs)
                if (needed) pick(needed)
              }}
              alsoConnects={platforms.filter((p) => p.via === platform.guide).map((p) => p.name)}
              onDeleted={() => forget(platform.name)}
            />
          )
      )}
    </div>
  )
}

export default App
