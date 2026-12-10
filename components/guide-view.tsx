import { useEffect, useRef, useState } from 'react'
import { browser } from '#imports'
import { CopyRow, Spotlight } from '@/components/copy-row'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { isActing, type Done } from '@/lib/guide/auto'
import type { GuideMessage, PlatformGuide, StepView } from '@/lib/guide/types'
import { saveKeys } from '@/lib/saved-keys'

type Screen =
  | { kind: 'loading' | 'away' | 'login' | 'reload' }
  | { kind: 'side'; title: string; text: string }
  | { kind: 'step'; step: StepView }

type Keys = NonNullable<StepView['keys']>

async function activeTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  return tab
}

async function send(message: GuideMessage) {
  const tab = await activeTab()
  if (tab?.id !== undefined) return browser.tabs.sendMessage(tab.id, message)
}

type Progress = Omit<Extract<GuideMessage, { type: 'guide:state' }>, 'type' | 'guide'>

/** Long enough for the user to see what is about to be clicked. */
const PAUSE_MS = 1200

async function readScreen(guide: PlatformGuide, progress: Progress): Promise<Screen> {
  const tab = await activeTab()
  const url = tab?.url ? new URL(tab.url) : undefined
  if (url && guide.isLoginPage(url)) return { kind: 'login' }
  const side = url && guide.sidePage?.(url)
  if (side) return { kind: 'side', ...side }
  if (url?.hostname !== new URL(guide.startUrl).hostname || tab?.id === undefined) return { kind: 'away' }
  // Not an error while the page is still loading.
  const loading = tab.status !== 'complete'
  try {
    const step: StepView | undefined = await browser.tabs.sendMessage(tab.id, { type: 'guide:state', guide: guide.id, ...progress })
    return step ? { kind: 'step', step } : { kind: 'loading' }
  } catch {
    return { kind: loading ? 'loading' : 'reload' }
  }
}

function useScreen(guide: PlatformGuide, progress: Progress, active: boolean) {
  const latest = useRef(progress)
  latest.current = progress

  const [screen, setScreen] = useState<Screen>({ kind: 'loading' })
  const [keys, setKeys] = useState<Keys>()

  useEffect(() => {
    // Not asking the page also removes its highlight.
    if (!active) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const next = await readScreen(guide, latest.current).catch((): Screen => ({ kind: 'loading' }))
      if (stopped) return
      setScreen(next)
      const own = next.kind === 'step' && (!next.step.keysFor || next.step.keysFor === guide.id)
      const found = own && next.step.keys?.appId ? next.step.keys : undefined
      if (found) setKeys((old) => (old?.appId === found.appId ? { ...old, ...found } : found))
      timer = setTimeout(poll, 500)
    }
    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [guide, active])

  return { screen, keys }
}

/** For a Secret the guide could not read: the user pastes it here. */
function PasteSecret({
  labels,
  appId,
  spot,
  onSecret
}: {
  labels: PlatformGuide['keyLabels']
  appId: string
  spot: boolean
  onSecret: (appId: string, secret: string) => void
}) {
  const [text, setText] = useState('')
  const [idText, setIdText] = useState('')
  // The guide could not read the ID either, so ask for it too.
  const needId = !appId
  const [wrong, setWrong] = useState(false)
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        const secret = text.trim()
        const id = needId ? idText.trim() : appId
        // The ID may still be on the clipboard from the step before.
        const ok = secret.length >= 20 && secret !== id && !/[\s•]/.test(secret) && (!needId || id.length >= 10)
        setWrong(!ok)
        if (ok) onSecret(id, secret)
      }}
    >
      {needId && (
        <Input aria-label={labels.id} placeholder={labels.id} value={idText} onChange={(e) => setIdText(e.target.value)} />
      )}
      <Spotlight on={spot} tag="Your turn: paste here">
        <Input aria-label={labels.secret} placeholder={labels.secret} value={text} onChange={(e) => setText(e.target.value)} />
      </Spotlight>
      {wrong && <p className="font-semibold text-[#ff1493]">That is not the {labels.secret}. Copy it from the page.</p>}
      <Button type="submit" className="w-full" disabled={!text.trim() || (needId && !idText.trim())}>
        Save
      </Button>
    </form>
  )
}

function Message({ title, text, action, onAction, detail }: { title: string; text: string; action?: string; onAction?: () => void; detail?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p>{text}</p>
        {action && (
          <Spotlight on>
            <Button className="w-full" onClick={onAction}>
              {action}
            </Button>
          </Spotlight>
        )}
        {detail && <p className="break-all text-center text-xs text-muted-foreground">{detail}</p>}
      </CardContent>
    </Card>
  )
}

function StepCard({
  guide,
  step,
  next,
  acting,
  failed,
  onStop,
  onCopied,
  onSecret
}: {
  guide: PlatformGuide
  step: StepView
  next?: string
  acting: boolean
  failed: boolean
  onStop?: () => void
  onCopied: (key: string) => void
  onSecret: (appId: string, secret: string) => void
}) {
  return (
    <>
      <p className="text-xs font-medium text-muted-foreground">
        Part {step.part} of {guide.parts.length}: {guide.parts[step.part - 1]}
      </p>
      <Card className={step.kind === 'manual' ? 'ring-2 ring-[#ff1493]' : undefined}>
        <CardHeader>
          <CardTitle>{step.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-base">{step.instruction}</p>
          {acting && (
            <div className="ours flex items-center gap-2">
              <p className="flex-1">{step.fill ? 'Filling…' : 'Clicking…'} nothing for you to do.</p>
              {onStop && (
                <Button variant="outline" size="sm" className="text-foreground" onClick={onStop}>
                  Stop
                </Button>
              )}
            </div>
          )}
          {failed && <p className="font-semibold text-[#ff1493]">The extension tried this step, but the page did not react. Please do it yourself.</p>}

          {step.fill && (
            <div className="space-y-2">
              <CopyRow
                label={step.fill.label}
                value={step.fill.value}
                spot={next !== undefined}
                onCopied={() => next && onCopied(next)}
              />
              <Button variant="ghost" className="w-full" onClick={() => void send({ type: 'guide:fill', guide: guide.id })}>
                Fill this for me
              </Button>
            </div>
          )}

          {step.askSecret && step.keys && (
            <PasteSecret labels={step.keyLabels ?? guide.keyLabels} appId={step.keys.appId} spot={step.askSecret.spot} onSecret={onSecret} />
          )}

          {step.note && <p className="text-muted-foreground">{step.note}</p>}

          {(step.kind === 'click' || step.kind === 'type') && (
            <Button variant="ghost" size="sm" onClick={() => void send({ type: 'guide:show', guide: guide.id })}>
              Show me where
            </Button>
          )}

          {step.skip && (
            <Button variant="outline" className="w-full" onClick={() => void send({ type: 'guide:skip', guide: guide.id, key: step.skip!.key })}>
              {step.skip.label}
            </Button>
          )}

          {step.links?.map((link, index) => (
            // A link is the next action only when the page has nothing to click.
            <Spotlight key={link.url} on={!acting && step.kind === 'info' && index === 0}>
              <Button
                variant={step.kind === 'info' ? 'default' : 'outline'}
                className="w-full"
                onClick={() => void (link.newTab ? browser.tabs.create({ url: link.url }) : browser.tabs.update({ url: link.url }))}
              >
                {link.label}
              </Button>
            </Spotlight>
          ))}
        </CardContent>
      </Card>
    </>
  )
}

export function GuideView({
  guide,
  active,
  onKeys
}: {
  guide: PlatformGuide
  active: boolean
  /** Called once both values are known. */
  onKeys: (keys: { appId: string; secret: string }) => void
}) {
  const [copied, setCopied] = useState<string[]>([])
  const [done, setDone] = useState<Done>({})
  const [clickForMe, setClickForMe] = useState(true)
  const [accepted, setAccepted] = useState(guide.terms?.acceptedByDefault ?? false)
  const [option, setOption] = useState(true)
  const { screen, keys } = useScreen(guide, { copied, done, clickForMe, accepted, option }, active)
  const step = screen.kind === 'step' ? screen.step : undefined
  const acting = isActing(step?.auto, done, clickForMe, accepted)
  const next = acting ? undefined : step?.copyFirst?.find((key) => !copied.includes(key))
  const auto = step?.auto
  const failed = clickForMe && !acting && !!auto && (done[auto.key] ?? 0) > 0
  const stoppable = acting && auto?.delay && !(auto.key in done) ? auto.key : undefined
  const stop = stoppable ? () => setDone((old) => ({ ...old, [stoppable]: 0 })) : undefined

  // Do the step after a pause, once. A change of step cancels the timer.
  const pending = active && acting && step?.auto && !(step.auto.key in done) ? step.auto.key : undefined
  useEffect(() => {
    if (!pending || !step) return
    const timer = setTimeout(() => {
      setDone((old) => ({ ...old, [pending]: Date.now() }))
      const link = step.auto?.link
      void (link ? browser.tabs.update({ url: link }) : send({ type: 'guide:auto', guide: guide.id, id: step.id }))
    }, step.auto?.delay ?? PAUSE_MS)
    return () => clearTimeout(timer)
  }, [pending])
  const appId = keys?.appId
  const secret = keys?.secret
  useEffect(() => {
    if (appId && secret) onKeys({ appId, secret })
  }, [appId, secret])

  // Keys of a second platform, found on the way: saved there while this guide goes on.
  const other = step?.keysFor && step.keysFor !== guide.id ? step.keysFor : undefined
  const otherId = other && step?.keys?.appId
  const otherSecret = other && step?.keys?.secret
  useEffect(() => {
    if (other && otherId && otherSecret) void saveKeys(other, { appId: otherId, secret: otherSecret })
  }, [other, otherId, otherSecret])

  const pasted = (id: string, secret: string) => {
    if (!other) return onKeys({ appId: id, secret })
    const next = step?.links?.[0]?.url
    void saveKeys(other, { appId: id, secret }).then(async () => {
      if (next) await browser.tabs.update({ url: next })
    })
  }

  const markCopied = (key: string) => setCopied((old) => (old.includes(key) ? old : [...old, key]))

  return (
      <main className={active ? 'flex-1 space-y-3 overflow-y-auto p-4' : 'hidden'}>
        <label className="flex items-center gap-2 rounded-lg border px-3 py-2">
          <input type="checkbox" checked={clickForMe} onChange={(e) => setClickForMe(e.target.checked)} />
          <span className="font-medium">Click for me</span>
          <span className="text-xs text-muted-foreground">when there is nothing to decide</span>
        </label>
        {guide.option && (
          <label className="flex items-start gap-2 rounded-lg border px-3 py-2">
            <input type="checkbox" className="mt-1" checked={option} onChange={(e) => setOption(e.target.checked)} />
            <span>
              <span className="font-medium">{guide.option.label}</span>
              <span className="block text-xs text-muted-foreground">{guide.option.hint}</span>
            </span>
          </label>
        )}
        {clickForMe && guide.terms && (
          <div className="rounded-lg border px-3 py-2">
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span className="font-medium">{guide.terms.label}</span>
            </label>
            <p className="pl-5 text-xs text-muted-foreground">
              Read:{' '}
              {guide.terms.links.map((link) => (
                <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="mr-2 underline">
                  {link.label}
                </a>
              ))}
            </p>
          </div>
        )}
        {screen.kind === 'step' && <StepCard key={screen.step.id} guide={guide} step={screen.step} next={next} acting={acting} failed={failed} onStop={stop} onCopied={markCopied} onSecret={pasted} />}
        {screen.kind === 'away' && (
          <Message
            title={`Let's get your ${guide.name} keys`}
            text={`We will point at every button you need. ${guide.startNote ? `${guide.startNote} ` : ''}Start here:`}
            action={`Open ${guide.name}`}
            detail={guide.startUrl}
            onAction={() => void browser.tabs.create({ url: guide.startUrl })}
          />
        )}
        {screen.kind === 'side' && <Message title={screen.title} text={screen.text} />}
        {screen.kind === 'login' && (
          <Message title="Your turn: log in" text={`Please log in to ${guide.name} yourself. The guide continues afterwards.`} />
        )}
        {screen.kind === 'reload' && (
          <Message
            title="Reload the page"
            text="The extension is not active on this page yet. Reload the page to start it."
            action="Reload"
            onAction={() => void browser.tabs.reload()}
          />
        )}
        {screen.kind === 'loading' && <p className="ours">Loading… please wait.</p>}

        {keys && (
          <Card>
            <CardHeader>
              <CardTitle>Your keys</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <CopyRow
                label={guide.keyLabels.id}
                value={keys.appId}
                spot={next === `${keys.appId}:appId`}
                onCopied={() => markCopied(`${keys.appId}:appId`)}
              />
              <p className="text-muted-foreground">{guide.keyLabels.secret}: not revealed yet.</p>
            </CardContent>
          </Card>
        )}
      </main>
  )
}
