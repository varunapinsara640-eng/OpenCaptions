import { useEffect, useId, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react'
import { Captions, X } from 'lucide-react'
import { useT, type MessageKey } from '../../i18n'
import { cx } from '../../lib/cx'
import { setUi, type UiState } from '../../state/store'
import { PANEL_ICONS } from './panel-icons'

type Panel = UiState['panel']
type SheetTab = Panel | 'transcript'
const TABS = (Object.keys(PANEL_ICONS) as Panel[]).map((id) => ({ id, icon: PANEL_ICONS[id] }))

type Snap = 'peek' | 'full'

export function MobileEditor({ transcript, panelBody }: { transcript: ReactNode; panelBody: (p: Panel) => ReactNode }) {
  const t = useT()
  const [open, setOpen] = useState<SheetTab | null>(null)
  const [snap, setSnap] = useState<Snap>('peek')
  const [dragY, setDragY] = useState(0)
  const drag = useRef<{ y0: number; t0: number } | null>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  const show = (p: SheetTab) => {
    if (open === p) return close()
    if (p !== 'transcript') setUi({ panel: p })
    setOpen(p)
  }
  function close() {
    setOpen(null)
    setSnap('peek')
    setDragY(0)
  }

  useEffect(() => {
    if (!open) return
    sheetRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        close()
        document.querySelector<HTMLElement>(`[data-testid="sheet-tab-${open}"]`)?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const onHandleDown = (e: RPointerEvent<HTMLDivElement>) => {
    drag.current = { y0: e.clientY, t0: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onHandleMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    setDragY(e.clientY - drag.current.y0)
  }
  const onHandleUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y0
    const v = dy / Math.max(1, e.timeStamp - drag.current.t0)
    drag.current = null
    setDragY(0)
    if (Math.abs(dy) < 6) setSnap((s) => (s === 'peek' ? 'full' : 'peek'))
    else if (dy > 0) {
      if (snap === 'full' && dy < 220 && v < 0.8) setSnap('peek')
      else close()
    } else setSnap('full')
  }

  const sheetTitle =
    open === null
      ? ''
      : open === 'transcript'
        ? t('editor.transcript')
        : t(`editor.panel.${open}` as MessageKey)

  return (
    <section
      className="relative flex shrink-0 flex-col border-t border-line bg-surface/95"
      aria-label={t('editor.panels')}
    >
      <div className="hidden" data-tour="transcript" />

      {open && (
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          tabIndex={-1}
          data-testid="bottom-sheet"
          data-snap={snap}
          className={cx(
            'fixed inset-x-0 bottom-0 pb-[env(safe-area-inset-bottom)] z-40 flex flex-col rounded-t-2xl border border-b-0 border-line bg-surface shadow-[0_-16px_48px_-16px_rgb(0_0_0/0.65)] outline-none',
            'animate-sheet',
            snap === 'full' ? 'top-[16dvh]' : 'top-[68dvh]',
          )}
          style={{
            transform: dragY ? `translateY(${Math.max(-40, dragY)}px)` : undefined,
            transition: dragY ? 'none' : 'transform 0.22s var(--ease-out)',
          }}
        >
          <div
            className="flex cursor-grab touch-none flex-col items-center pt-2 active:cursor-grabbing"
            onPointerDown={onHandleDown}
            onPointerMove={onHandleMove}
            onPointerUp={onHandleUp}
            onPointerCancel={onHandleUp}
            data-testid="sheet-handle"
          >
            <span className="h-1 w-9 rounded-full bg-line-strong" aria-hidden />
            <div className="flex w-full items-center gap-2 px-4 pb-2 pt-2">
              <h2 id={titleId} className="font-display text-sm font-semibold">
                {sheetTitle}
              </h2>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setSnap((s) => (s === 'peek' ? 'full' : 'peek'))}
                className="ms-auto rounded-full px-2.5 py-1 text-xs font-medium text-muted hover:bg-raised hover:text-fg"
                aria-expanded={snap === 'full'}
              >
                {snap === 'full' ? t('sheet.collapse') : t('sheet.expand')}
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={close}
                aria-label={t('common.close')}
                className="grid size-8 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg"
                data-testid="sheet-close"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </div>
          <div className="oc-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
            {open === 'transcript' ? transcript : panelBody(open)}
          </div>
        </div>
      )}

      <nav
        className="relative z-40 flex h-14 shrink-0 flex-nowrap items-center gap-1 overflow-x-auto px-2 pb-[env(safe-area-inset-bottom)]"
        aria-label={t('editor.panels')}
        data-tour="panels"
      >
        <TabButton
          active={open === 'transcript'}
          onClick={() => show('transcript')}
          label={t('editor.transcript')}
          icon={Captions}
          testId="sheet-tab-transcript"
          expanded={open === 'transcript'}
        />
        {TABS.map(({ id, icon }) => (
          <TabButton
            key={id}
            active={open === id}
            onClick={() => show(id)}
            label={t(`editor.panel.${id}` as MessageKey)}
            icon={icon}
            testId={`sheet-tab-${id}`}
            expanded={open === id}
          />
        ))}
      </nav>
    </section>
  )
}

function TabButton({
  active,
  expanded,
  onClick,
  label,
  icon: Icon,
  testId,
}: {
  active: boolean
  expanded?: boolean
  onClick: () => void
  label: string
  icon: (typeof PANEL_ICONS)[Panel]
  testId: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-expanded={expanded}
      data-testid={testId}
      className={cx(
        'flex h-11 min-w-[58px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium transition-colors',
        active ? 'bg-raised text-fg' : 'text-muted hover:bg-raised/60 hover:text-fg',
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="max-w-[64px] truncate leading-none">{label}</span>
    </button>
  )
}