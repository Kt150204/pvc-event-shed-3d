const I = ({ children, size = 20, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
)
export const IcSun = (p) => (
  <I {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </I>
)
export const IcMoon = (p) => (
  <I {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </I>
)
export const IcRuler = (p) => (
  <I {...p}>
    <path d="M3 17 17 3l4 4L7 21z" />
    <path d="m7 13 2 2M10 10l2 2M13 7l2 2" />
  </I>
)
export const IcExpand = (p) => (
  <I {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </I>
)
export const IcShrink = (p) => (
  <I {...p}>
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </I>
)
export const IcMore = (p) => (
  <I {...p}>
    <circle cx="5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="19" cy="12" r="1.2" fill="currentColor" />
  </I>
)
export const IcTop = (p) => (
  <I {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M8 8h8M8 12h3M13 12h3M8 16h8" />
  </I>
)
export const IcFront = (p) => (
  <I {...p}>
    <path d="M3 20h18M5 20V10l7-5 7 5v10" />
    <path d="M10 20v-5h4v5" />
  </I>
)
export const IcSide = (p) => (
  <I {...p}>
    <path d="M3 20h18M4 20v-6l5-3 5 3v6M14 20v-9l3-2 3 2v9" />
  </I>
)
export const IcReset = (p) => (
  <I {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </I>
)
export const IcPlus = (p) => (
  <I {...p}>
    <path d="M12 5v14M5 12h14" />
  </I>
)
export const IcMinus = (p) => (
  <I {...p}>
    <path d="M5 12h14" />
  </I>
)
export const IcWalk = (p) => (
  <I {...p}>
    <circle cx="13" cy="4" r="2" />
    <path d="m9 21 2-6 3 2v4M7 12l3-4 4 1 2 3 3 1M11 15l-1-4" />
  </I>
)
export const IcOrbit = (p) => (
  <I {...p}>
    <ellipse cx="12" cy="12" rx="10" ry="4" />
    <path d="M12 8v8" />
    <circle cx="12" cy="12" r="2.2" />
  </I>
)
export const IcClose = (p) => (
  <I {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </I>
)
export const IcCamera = (p) => (
  <I {...p}>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </I>
)
export const IcCube = (p) => (
  <I {...p}>
    <path d="M12 3 3 7.5v9L12 21l9-4.5v-9z" />
    <path d="M3 7.5 12 12l9-4.5M12 12v9" />
  </I>
)
export const IcAR = (p) => (
  <I {...p}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
    <path d="M12 7.5 8 9.7v4.6l4 2.2 4-2.2V9.7z" />
  </I>
)
export const IcInfo = (p) => (
  <I {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6M12 7.5v.01" />
  </I>
)
export const IcGauge = (p) => (
  <I {...p}>
    <path d="M4 18a8 8 0 1 1 16 0" />
    <path d="m12 18 4-6" />
  </I>
)
export const IcArrow = ({ dir = 'up', ...p }) => {
  const r = { up: 0, right: 90, down: 180, left: 270 }[dir]
  return (
    <I {...p} style={{ transform: `rotate(${r}deg)` }}>
      <path d="M12 19V5M6 11l6-6 6 6" />
    </I>
  )
}
export const IcTurn = ({ dir = 'left', ...p }) => (
  <I {...p} style={{ transform: dir === 'right' ? 'scaleX(-1)' : undefined }}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-2" />
  </I>
)
export const IcRoof = (p) => (
  <I {...p}>
    <path d="M2.5 11 12 4.5l9.5 6.5" />
    <path d="M5 10v9.5M19 10v9.5M3.5 19.5h17" />
    <path d="M9 19.5v-5h6v5" />
  </I>
)
export const IcInside = (p) => (
  <I {...p}>
    <path d="M2.5 9 12 3.5 21.5 9" />
    <path d="M7 20.5v-6h10v6M4.5 20.5h15" />
    <circle cx="12" cy="10.5" r="1.6" />
  </I>
)
