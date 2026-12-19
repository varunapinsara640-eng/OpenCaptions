import { useEffect, useState } from 'react'

const STEPS = [
  'Audio track එක සකසමින්...',
  'MAX AI මගින් සිංහල හඬ හඳුනාගනිමින්...',
  'Premiere-style timestamps ගලපමින්...',
]

export function SiriCaptionLoader({
  open,
  label,
  percent,
}: {
  open: boolean
  label?: string
  percent?: number
}) {
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    if (!open) {
      setIdx(0)
      return
    }
    const id = window.setInterval(() => setIdx((i) => (i + 1) % STEPS.length), 1800)
    return () => window.clearInterval(id)
  }, [open])

  if (!open) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70 px-6 backdrop-blur-md"
    >
      <div className="relative flex size-36 items-center justify-center">
        <div
          className="absolute inset-0 rounded-full opacity-75 blur-xl"
          style={{
            background:
              'conic-gradient(from 0deg, #38bdf8, #a855f7, #ec4899, #22d3ee, #38bdf8)',
            animation: 'siriSpin 2.6s linear infinite',
          }}
        />
        <div
          className="absolute inset-1 rounded-full p-[3px]"
          style={{
            background:
              'conic-gradient(from 0deg, #38bdf8, #c084fc, #f472b6, transparent 72%)',
            animation: 'siriSpin 1.4s linear infinite',
          }}
        >
          <div className="flex h-full w-full items-center justify-center rounded-full bg-zinc-950/95">
            <div className="flex items-end gap-1">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="w-1.5 rounded-full bg-gradient-to-t from-sky-400 via-fuchsia-400 to-pink-300"
                  style={{
                    height: '26px',
                    animation: `siriPulse 1s ease-in-out ${bar * 0.14}s infinite alternate`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-6 text-center text-sm font-medium text-white">
        {label || STEPS[idx]}
      </p>
      {typeof percent === 'number' && Number.isFinite(percent) && (
        <p className="mt-1 text-xs text-zinc-300">{Math.round(percent)}%</p>
      )}

      <style>{`
        @keyframes siriSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes siriPulse {
          0% { transform: scaleY(0.35); opacity: 0.55; }
          100% { transform: scaleY(1.15); opacity: 1; }
        }
      `}</style>
    </div>
  )
}