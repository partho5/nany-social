import { Finished } from '@/components/finished'
import { Spotlight } from '@/components/copy-row'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { config } from '@/lib/config'
import type { PlatformGuide } from '@/lib/guide/types'
import { useSavedKeys } from '@/lib/saved-keys'

/** The reminder that goes with Instagram's keys: the Instagram account must be linked to the Facebook Page. */
const LINKED = 'Your Instagram account must be a Business or Creator account, connected to your Facebook Page.'

/**
 * A platform with no guide of its own, which uses another platform's keys.
 * Instagram connects through the Facebook app, so Facebook's keys are Instagram's too.
 */
export function ViaView({
  platform,
  source,
  onOpenSource
}: {
  platform: string
  source: PlatformGuide
  onOpenSource: () => void
}) {
  const saved = useSavedKeys(source.id)
  if (saved === undefined) return null

  if (saved) {
    return (
      <Finished
        platform={platform}
        labels={source.keyLabels}
        keys={saved}
        intro={
          <>
            {platform} uses your {source.name} keys. Copy these two into <strong>{config.appName}</strong> and keep the Secret
            private.
          </>
        }
        extra={
          <Card>
            <CardContent className="space-y-1">
              <p className="font-medium">Before you connect {platform}</p>
              <p className="text-muted-foreground">{LINKED}</p>
            </CardContent>
          </Card>
        }
      />
    )
  }

  return (
    <main className="flex-1 space-y-3 overflow-y-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Connect {source.name} first</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-base">
            {platform} uses the same keys as {source.name}. Connect {source.name}, and {platform} is connected automatically.
          </p>
          <p className="text-muted-foreground">{LINKED}</p>
          <Spotlight on>
            <Button className="w-full" onClick={onOpenSource}>
              Connect {source.name}
            </Button>
          </Spotlight>
        </CardContent>
      </Card>
    </main>
  )
}
