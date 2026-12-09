import { useState, type ReactNode } from 'react'
import { CopyRow } from '@/components/copy-row'
import { Tick } from '@/components/tick'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { config } from '@/lib/config'
import { KEEP_DAYS, type Keys } from '@/lib/saved-keys'

/** The last screen of every platform: the two values the user came for. */
export function Finished({
  platform,
  labels,
  keys,
  onAgain,
  onDelete,
  intro,
  extra
}: {
  platform: string
  labels: { id: string; secret: string }
  keys: Keys
  /** Without these, the keys belong to another platform and are only shown, not managed here. */
  onAgain?: () => void
  onDelete?: () => void
  intro?: ReactNode
  extra?: ReactNode
}) {
  const [copied, setCopied] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const next = [labels.id, labels.secret].find((label) => !copied.includes(label))
  const row = (label: string, value: string) => (
    <CopyRow
      label={label}
      value={value}
      wrap
      spot={next === label}
      onCopied={() => setCopied((old) => [...old, label])}
    />
  )

  return (
    <main className="flex-1 space-y-4 overflow-y-auto p-4">
      <div className="space-y-2 text-center">
        <Tick animated className="mx-auto size-28" />
        <h2 className="text-xl font-semibold">{platform} is done</h2>
        <p className="text-base">
          {intro ?? (
            <>
              Copy these two into <strong>{config.appName}</strong> and keep the Secret private.
            </>
          )}
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4">
          {row(labels.id, keys.appId)}
          {row(labels.secret, keys.secret)}
        </CardContent>
      </Card>

      {extra}

      <p className="text-center text-xs text-muted-foreground">Saved on this computer for {KEEP_DAYS} days.</p>
      {onAgain && onDelete && (
      <div className="flex flex-col gap-2">
        <Button variant="outline" onClick={onAgain}>
          Set up again
        </Button>
        {confirming ? (
          <Card className="ring-2 ring-destructive">
            <CardContent className="space-y-3">
              <p className="font-semibold">Delete your {platform} keys from this computer?</p>
              <p className="text-muted-foreground">
                Make sure you have copied both values first. To get them again, you must set up {platform} again.
              </p>
              <div className="flex gap-2">
                <Button variant="destructive" className="flex-1" onClick={onDelete}>
                  Yes, delete
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => setConfirming(false)}>
                  Keep them
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            Delete from this computer
          </Button>
        )}
      </div>
      )}
    </main>
  )
}
