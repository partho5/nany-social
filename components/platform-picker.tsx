import { Tick } from '@/components/tick'
import { config } from '@/lib/config'
import { useSavedKeys } from '@/lib/saved-keys'
import { platforms, type Platform } from '@/lib/platforms'

function Badge({ platform }: { platform: Platform }) {
  // Facebook's mark is already a disc; a second disc behind it would look like a ring.
  if (platform.round) {
    return (
      <svg viewBox="0 0 24 24" className="size-11 shrink-0 fill-current" style={{ color: platform.color }} aria-hidden="true">
        <path d={platform.icon} />
      </svg>
    )
  }
  return (
    <span
      className="flex size-11 shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ background: platform.color }}
    >
      {platform.icon ? (
        <svg viewBox="0 0 24 24" className="size-6 fill-current" aria-hidden="true">
          <path d={platform.icon} />
        </svg>
      ) : (
        platform.letters
      )}
    </span>
  )
}

function SavedMark({ platform }: { platform: string }) {
  if (!useSavedKeys(platform)) return null
  return (
    <span className="flex items-center gap-1 text-xs font-semibold text-green-600">
      <Tick className="size-4" />
      Keys saved
    </span>
  )
}

export function PlatformPicker({ onPick }: { onPick: (platform: Platform) => void }) {
  return (
    <main className="flex-1 space-y-4 overflow-y-auto p-4">
      <div className="space-y-2 text-center">
        <img src="/icon/128.png" alt="" className="mx-auto size-20" />
        <h1 className="text-xl font-semibold">{config.appName}</h1>
        <p className="text-muted-foreground">Where do you want to start?</p>
      </div>

      <div className="space-y-2">
        {platforms.map((platform) => (
          <button
            key={platform.name}
            type="button"
            disabled={!platform.guide && !platform.via}
            onClick={() => onPick(platform)}
            className="flex w-full items-center gap-3 rounded-xl border p-3 text-left enabled:cursor-pointer enabled:hover:bg-muted disabled:opacity-45"
          >
            <Badge platform={platform} />
            <span className="flex-1 text-base font-medium">{platform.name}</span>
            {(platform.guide ?? platform.via) && <SavedMark platform={(platform.guide ?? platform.via)!.id} />}
            {!platform.guide && !platform.via && <span className="text-xs">Coming soon</span>}
          </button>
        ))}
      </div>
    </main>
  )
}
