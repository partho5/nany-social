import { useEffect, useRef, useState, type ReactNode } from 'react'
import { browser } from '#imports'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { isActing, type Done } from '@/lib/guide/auto'
import type { GuideMessage, PlatformGuide, StepView } from '@/lib/guide/types'

type Screen =
  | { kind: 'loading' | 'away' | 'login' | 'reload' }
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

type Progress = Omit<Extract<GuideMessage, { type: 'guide:state' }>, 'type'>

/** Long enough for the user to see what is about to be clicked. */
const PAUSE_MS = 1200

async function readScreen(guide: PlatformGuide, progress: Progress): Promise<Screen> {
  const tab = await activeTab()
  const url = tab?.url ? new URL(tab.url) : undefined
  if (url && guide.isLoginPage(url)) return { kind: 'login' }
  if (url?.hostname !== new URL(guide.startUrl).hostname || tab?.id === undefined) return { kind: 'away' }
  // Not an error while the page is still loading.
  const loading = tab.status !== 'complete'
  try {
    const step: StepView | undefined = await browser.tabs.sendMessage(tab.id, { type: 'guide:state', ...progress })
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
      // Keys stay in memory only, never saved to disk.
      const found = next.kind === 'step' ? next.step.keys : undefined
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

/** Makes the one control the user should press next impossible to miss. */
function Spotlight({ on, children }: { on?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (on) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [on])
  return (
    <div ref={ref} data-spot={on ? 'true' : undefined} className="space-y-2 text-center">
      {on && <span className="spot-tag">Your turn: click here</span>}
      <div className={on ? 'spot' : undefined}>{children}</div>
    </div>
  )
}

function CopyRow({
  label,
  value,
  hidden,
  spot,
  onCopied
}: {
  label: string
  value: string
  hidden?: boolean
  spot?: boolean
  onCopied?: () => void
}) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-mono">{hidden ? '••••••••••••' : value}</p>
      </div>
      <Spotlight on={spot}>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(value)
            onCopied?.()
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </Spotlight>
    </div>
  )
}

function Message({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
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
  onCopied
}: {
  guide: PlatformGuide
  step: StepView
  next?: string
  acting: boolean
  failed: boolean
  onStop?: () => void
  onCopied: (key: string) => void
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
          {failed && <p className="font-semibold text-[#ff1493]">That did not go through. Your turn.</p>}

          {step.fill && (
            <div className="space-y-2">
              <CopyRow
                label={step.fill.label}
                value={step.fill.value}
                spot={next !== undefined}
                onCopied={() => next && onCopied(next)}
              />
              <Button variant="ghost" className="w-full" onClick={() => void send({ type: 'guide:fill' })}>
                Fill this for me
              </Button>
            </div>
          )}

          {step.note && <p className="text-muted-foreground">{step.note}</p>}

          {(step.kind === 'click' || step.kind === 'type') && (
            <Button variant="ghost" size="sm" onClick={() => void send({ type: 'guide:show' })}>
              Show me where
            </Button>
          )}

          {step.links?.map((link, index) => (
            // A link is the next action only when the page has nothing to click.
            <Spotlight key={link.url} on={!acting && step.kind === 'info' && index === 0}>
              <Button
                variant={step.kind === 'info' ? 'default' : 'outline'}
                className="w-full"
                onClick={() => void browser.tabs.update({ url: link.url })}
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

export function GuideView({ guide, active }: { guide: PlatformGuide; active: boolean }) {
  const [copied, setCopied] = useState<string[]>([])
  const [done, setDone] = useState<Done>({})
  const [clickForMe, setClickForMe] = useState(true)
  const [accepted, setAccepted] = useState(false)
  const { screen, keys } = useScreen(guide, { copied, done, clickForMe, accepted }, active)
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
      void (link ? browser.tabs.update({ url: link }) : send({ type: 'guide:auto', id: step.id }))
    }, step.auto?.delay ?? PAUSE_MS)
    return () => clearTimeout(timer)
  }, [pending])
  const markCopied = (key: string) => setCopied((old) => (old.includes(key) ? old : [...old, key]))

  return (
      <main className={active ? 'flex-1 space-y-3 overflow-y-auto p-4' : 'hidden'}>
        <label className="flex items-center gap-2 rounded-lg border px-3 py-2">
          <input type="checkbox" checked={clickForMe} onChange={(e) => setClickForMe(e.target.checked)} />
          <span className="font-medium">Click for me</span>
          <span className="text-xs text-muted-foreground">when there is nothing to decide</span>
        </label>
        {clickForMe && (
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
        {screen.kind === 'step' && <StepCard key={screen.step.id} guide={guide} step={screen.step} next={next} acting={acting} failed={failed} onStop={stop} onCopied={markCopied} />}
        {screen.kind === 'away' && (
          <Message
            title={`Let's get your ${guide.name} keys`}
            text="We will point at every button you need. Start by opening this page:"
            action={guide.startUrl}
            onAction={() => void browser.tabs.create({ url: guide.startUrl })}
          />
        )}
        {screen.kind === 'login' && (
          <Message title="Your turn: log in" text={`Please log in to ${guide.name} yourself. The guide continues afterwards.`} />
        )}
        {screen.kind === 'reload' && (
          <Message
            title="Reload the page"
            text="The guide cannot see this page yet."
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
                label="App ID"
                value={keys.appId}
                spot={next === `${keys.appId}:appId`}
                onCopied={() => markCopied(`${keys.appId}:appId`)}
              />
              {keys.secret ? (
                <CopyRow
                  label="App Secret"
                  value={keys.secret}
                  hidden
                  spot={next === `${keys.appId}:secret`}
                  onCopied={() => markCopied(`${keys.appId}:secret`)}
                />
              ) : (
                <p className="text-muted-foreground">App Secret: not revealed yet.</p>
              )}
            </CardContent>
          </Card>
        )}
      </main>
  )
}
