import { useMemo, useState } from 'react'
import { browser } from '#imports'
import { Finished } from '@/components/finished'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spotlight } from '@/components/copy-row'
import { GuideView } from '@/components/guide-view'
import type { PlatformGuide } from '@/lib/guide/types'
import { deleteKeys, saveKeys, useSavedKeys, type Keys } from '@/lib/saved-keys'

/** One platform: its guide until the keys are saved, then the final screen. */
export function PlatformView({
  guide,
  active,
  alsoConnects = [],
  needs,
  onOpenNeeded,
  onDeleted
}: {
  guide: PlatformGuide
  active: boolean
  /** Platforms that use this platform's keys; told about only once the keys are saved. */
  alsoConnects?: string[]
  /** The platform whose app this guide works on. */
  needs?: PlatformGuide
  onOpenNeeded?: () => void
  onDeleted: () => void
}) {
  const saved = useSavedKeys(guide.id)
  const [again, setAgain] = useState(false)
  const source = useSavedKeys(needs?.id ?? guide.id)
  const second = useSavedKeys(guide.alsoSaves?.id ?? guide.id)
  // The app to carry on with: the needed platform's, or on "Set up again" this one's own.
  const appId = (needs ? source : again ? saved : null)?.appId
  const here = useMemo(() => (appId && guide.appPage ? { ...guide, startUrl: guide.appPage({ appId }) } : guide), [guide, appId])

  if (saved === undefined || source === undefined) return null

  if (needs && !saved && !source) {
    if (!active) return null
    return (
      <main className="flex-1 space-y-3 overflow-y-auto p-4">
        <Card>
          <CardHeader>
            <CardTitle>Connect {needs.name} first</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-base">
              {guide.name} lives in your {needs.name} app. Connect {needs.name} with "Also set up {guide.name}" ticked, and {guide.name} is
              connected too.
            </p>
            <Spotlight on>
              <Button className="w-full" onClick={onOpenNeeded}>
                Connect {needs.name}
              </Button>
            </Spotlight>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (saved && !again) {
    if (!active) return null
    return (
      <Finished
        platform={guide.name}
        labels={guide.keyLabels}
        keys={saved}
        extra={
          <>
            {guide.finishedNote && (
              <Card>
                <CardContent className="space-y-1">
                  <p className="font-medium">{guide.finishedNote.title}</p>
                  <p className="text-muted-foreground">{guide.finishedNote.text}</p>
                </CardContent>
              </Card>
            )}
            {guide.alsoSaves && second && (
              <Card>
                <CardContent className="space-y-1">
                  <p className="font-medium">{guide.alsoSaves.name} connected too</p>
                  <p className="text-muted-foreground">Its own two keys are saved under "{guide.alsoSaves.name}" on the first screen.</p>
                </CardContent>
              </Card>
            )}
            {alsoConnects.length > 0 && (
            <Card>
              <CardContent className="space-y-1">
                <p className="font-medium">{alsoConnects.join(' and ')} connected too</p>
                <p className="text-muted-foreground">
                  If your Instagram account is a Business or Creator account connected to your Facebook Page, {alsoConnects.join(' and ')}{' '}
                  uses these same keys. Nothing more to set up.
                </p>
              </CardContent>
            </Card>
            )}
          </>
        }
        onAgain={() => {
          // Leave the page showing the old keys, so they are not read again.
          void browser.tabs.create({ url: guide.appPage && !needs ? guide.appPage(saved) : here.startUrl })
          setAgain(true)
        }}
        onDelete={() => void deleteKeys(guide.id).then(onDeleted)}
      />
    )
  }

  const keep = (keys: Keys) => void saveKeys(guide.id, keys).then(() => setAgain(false))
  return <GuideView guide={here} active={active} onKeys={keep} />
}
