// Keys kept for the user in the extension's own storage, which web pages cannot
// read. Base64 only hides them from a casual glance: it is NOT encryption.
import { useEffect, useState } from 'react'
import { browser } from '#imports'

export interface Keys {
  appId: string
  secret: string
}

interface Stored {
  data: string
  savedAt: number
}

export const KEEP_DAYS = 7
const KEEP_MS = KEEP_DAYS * 24 * 60 * 60 * 1000
const PREFIX = 'keys:'

const expired = (record: Stored) => Date.now() - record.savedAt > KEEP_MS

export async function loadKeys(platform: string): Promise<Keys | null> {
  const name = PREFIX + platform
  const record = (await browser.storage.local.get(name))[name] as Stored | undefined
  if (!record) return null
  if (expired(record)) {
    await browser.storage.local.remove(name)
    return null
  }
  return JSON.parse(atob(record.data)) as Keys
}

export async function saveKeys(platform: string, { appId, secret }: Keys) {
  const old = await loadKeys(platform)
  // Saving the same pair again must not restart the 7 days.
  if (old?.appId === appId && old.secret === secret) return
  const record: Stored = { data: btoa(JSON.stringify({ appId, secret })), savedAt: Date.now() }
  await browser.storage.local.set({ [PREFIX + platform]: record })
}

export const deleteKeys = (platform: string) => browser.storage.local.remove(PREFIX + platform)

export async function removeExpiredKeys() {
  const all = await browser.storage.local.get(null)
  const old = Object.keys(all).filter((name) => name.startsWith(PREFIX) && expired(all[name] as Stored))
  if (old.length) await browser.storage.local.remove(old)
}

/** `undefined` while loading, `null` when nothing is saved. */
export function useSavedKeys(platform: string) {
  const [keys, setKeys] = useState<Keys | null>()
  useEffect(() => {
    const read = () => void loadKeys(platform).then(setKeys)
    read()
    browser.storage.local.onChanged.addListener(read)
    return () => browser.storage.local.onChanged.removeListener(read)
  }, [platform])
  return keys
}
