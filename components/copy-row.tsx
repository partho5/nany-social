import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

/** Makes the one control the user should press next impossible to miss. */
export function Spotlight({
  on,
  tag = 'Your turn: click here',
  children
}: {
  on?: boolean
  tag?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (on) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [on])
  return (
    <div ref={ref} data-spot={on ? 'true' : undefined} className="space-y-2 text-center">
      {on && <span className="spot-tag">{tag}</span>}
      <div className={on ? 'spot' : undefined}>{children}</div>
    </div>
  )
}

export function CopyRow({
  label,
  value,
  wrap,
  spot,
  onCopied
}: {
  label: string
  value: string
  /** Show the whole value on several lines instead of cutting it off. */
  wrap?: boolean
  spot?: boolean
  onCopied?: () => void
}) {
  // Counts the copies, so that each one replays the animation.
  const [copies, setCopies] = useState(0)
  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={wrap ? 'font-mono break-all' : 'truncate font-mono'}>{value}</p>
      </div>
      <div className="relative">
        <Spotlight on={spot}>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Copy ${label}`}
            onClick={async () => {
              await navigator.clipboard.writeText(value)
              onCopied?.()
              setCopies((n) => n + 1)
            }}
          >
            Copy
          </Button>
        </Spotlight>
        {/* The button stays as it is; a green word floats up from it and fades. */}
        {copies > 0 && (
          <span key={copies} role="status" className="copied-float">
            Copied
          </span>
        )}
      </div>
    </div>
  )
}
