import { useState } from 'react'
import { browser } from '#imports'
import { Finished } from '@/components/finished'
import { GuideView } from '@/components/guide-view'
import type { PlatformGuide } from '@/lib/guide/types'
import { deleteKeys, saveKeys, useSavedKeys, type Keys } from '@/lib/saved-keys'

/** One platform: its guide until the keys are saved, then the final screen. */
export function PlatformView({
  guide,
  active,
  onDeleted
}: {
  guide: PlatformGuide
  active: boolean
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
