/** A green tick: filled circle by default, drawn stroke by stroke when animated. */
export function Tick({ className, animated }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 52 52" className={`${animated ? 'tick-animated' : ''} ${className ?? ''}`} aria-hidden="true">
      <circle className="tick-circle" cx="26" cy="26" r="24" fill="#16a34a" />
      <path
        className="tick-mark"
        d="M14 27.5 22.5 36 39 18.5"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
      />
    </svg>
  )
}
