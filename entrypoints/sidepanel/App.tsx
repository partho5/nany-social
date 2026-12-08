import { useEffect, useRef, useState, type ReactNode } from 'react'
import { browser } from '#imports'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { facebook } from '@/lib/guide/facebook'
import type { GuideMessage, StepView } from '@/lib/guide/types'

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

async function readScreen(copied: string[]): Promise<Screen> {
  const tab = await activeTab()
  const url = tab?.url ? new URL(tab.url) : undefined
  if (url?.hostname === 'www.facebook.com' && url.pathname.startsWith('/login')) return { kind: 'login' }
  if (url?.hostname !== 'developers.facebook.com' || tab?.id === undefined) return { kind: 'away' }
  // Not an error while the page is still loading.
  const loading = tab.status !== 'complete'
  try {
    const step: StepView | undefined = await browser.tabs.sendMessage(tab.id, { type: 'guide:state', copied })
    return step ? { kind: 'step', step } : { kind: 'loading' }
  } catch {
    return { kind: loading ? 'loading' : 'reload' }
  }
}

function useScreen(copied: string[]) {
  const latestCopied = useRef(copied)
  latestCopied.current = copied

  const [screen, setScreen] = useState<Screen>({ kind: 'loading' })
  const [keys, setKeys] = useState<Keys>()

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const next = await readScreen(latestCopied.current).catch((): Screen => ({ kind: 'loading' }))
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
  }, [])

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
      {on && <span className="spot-tag">Click here</span>}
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

function StepCard({ step, next, onCopied }: { step: StepView; next?: string; onCopied: (key: string) => void }) {
  const [typed, setTyped] = useState('')
  const value = step.fill?.value ?? typed.trim()

  return (
    <>
      <p className="text-xs font-medium text-muted-foreground">
        Part {step.part} of {facebook.parts.length}: {facebook.parts[step.part - 1]}
      </p>
      <Card className={step.kind === 'manual' ? 'ring-2 ring-[#ff1493]' : undefined}>
        <CardHeader>
          <CardTitle>{step.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-base">{step.instruction}</p>

          {step.fill && (
            <div className="space-y-2">
              {step.fill.value ? (
                <CopyRow
                  label={step.fill.label}
                  value={step.fill.value}
                  spot={next !== undefined}
                  onCopied={() => next && onCopied(next)}
                />
              ) : (
                <Input
                  aria-label={step.fill.label}
                  placeholder={step.fill.label}
                  maxLength={30}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                />
              )}
              <Spotlight on={!step.fill.value && !!value}>
                <Button
                  variant={step.fill.value ? 'ghost' : 'default'}
                  className="w-full"
                  disabled={!value}
                  onClick={() => void send({ type: 'guide:fill', value })}
                >
                  Fill this for me
                </Button>
              </Spotlight>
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
            <Spotlight key={link.url} on={step.kind === 'info' && index === 0}>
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

function App() {
  const [copied, setCopied] = useState<string[]>([])
  const { screen, keys } = useScreen(copied)
  const next = screen.kind === 'step' ? screen.step.copyFirst?.find((key) => !copied.includes(key)) : undefined
  const markCopied = (key: string) => setCopied((old) => (old.includes(key) ? old : [...old, key]))

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="border-b px-4 py-3">
        <h1 className="text-lg font-semibold">Nany Social</h1>
        <p className="text-sm text-muted-foreground">{facebook.name} setup guide</p>
      </header>

      <main className="flex-1 space-y-3 overflow-y-auto p-4">
        {screen.kind === 'step' && <StepCard key={screen.step.id} step={screen.step} next={next} onCopied={markCopied} />}
        {screen.kind === 'away' && (
          <Message
            title="Let's get your Facebook keys"
            text="We will point at every button you need. Start by opening this page:"
            action={facebook.startUrl}
            onAction={() => void browser.tabs.create({ url: facebook.startUrl })}
          />
        )}
        {screen.kind === 'login' && (
          <Message title="Your turn: log in" text="Please log in to Facebook yourself. The guide continues afterwards." />
        )}
        {screen.kind === 'reload' && (
          <Message
            title="Reload the page"
            text="The guide cannot see this page yet."
            action="Reload"
            onAction={() => void browser.tabs.reload()}
          />
        )}
        {screen.kind === 'loading' && <p className="text-muted-foreground">Loading…</p>}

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
    </div>
  )
}

export default App
