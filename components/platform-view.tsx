import { useState } from 'react'
import { browser } from '#imports'
import { Finished } from '@/components/finished'
import { Card, CardContent } from '@/components/ui/card'
import { GuideView } from '@/components/guide-view'
import type { PlatformGuide } from '@/lib/guide/types'
import { deleteKeys, saveKeys, useSavedKeys, type Keys } from '@/lib/saved-keys'

/** One platform: its guide until the keys are saved, then the final screen. */
export function PlatformView({
  guide,
  active,
  alsoConnects = [],
  onDeleted
}: {
  guide: PlatformGuide
  active: boolean
  /** Platforms that use this platform's keys; told about only once the keys are saved. */
  alsoConnects?: string[]
  onDeleted: () => void
}) {
  const saved = useSavedKeys(guide.id)
  const [again, setAgain] = useState(false)

  if (saved === undefined) return null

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
          void browser.tabs.create({ url: guide.startUrl })
          setAgain(true)
        }}
        onDelete={() => void deleteKeys(guide.id).then(onDeleted)}
      />
    )
  }

  const keep = (keys: Keys) => void saveKeys(guide.id, keys).then(() => setAgain(false))
  return <GuideView guide={guide} active={active} onKeys={keep} />
}
