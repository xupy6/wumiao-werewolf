import type { AvatarConfig } from '../types'

interface Props {
  avatar: AvatarConfig
  name: string
  size?: number
  dead?: boolean
  speaking?: boolean
  className?: string
}

const INK = '#241f19'

function Hair({ style, color }: { style: string; color: string }) {
  switch (style) {
    case 'scholar':
      return (
        <g fill={color}>
          <path d="M22 44c-2-19 9-29 27-29 17 0 28 8 29 25 0 6-2 10-3 13l-4-11c-13-9-30-8-43 2l-4 10c-1-4-2-7-2-10Z" />
          <path d="M51 15l8-8 5 12-7 2Z" />
        </g>
      )
    case 'bob':
      return (
        <g fill={color}>
          <path d="M20 50c-2-13 0-27 12-33 12-6 31-3 38 8 7 12 3 24 0 31l-7 2c1-9-1-16-4-20-8 3-21 3-31-1-3 7-3 16-1 22l-7-9Z" />
        </g>
      )
    case 'wild':
      return (
        <g fill={color}>
          <path d="M19 48c-7-11-7-22 3-29 3-8 12-10 17-7 7-7 22-2 24 8 8 4 10 15 4 26l-7-7c-2-8-5-12-10-15-7 5-18 5-25 0-3 8-3 15-1 22l-5 2Z" />
          <path d="M19 47l-9 6 11 4M80 45l9 7-9 4" />
        </g>
      )
    case 'braid':
      return (
        <g fill={color}>
          <path d="M21 49c-3-17 4-30 20-32 19-2 33 9 36 27l-3 17-6-3c1-13-2-24-9-29-11 7-26 8-35 3-2 8-1 14 3 21l-6-4Z" />
          <circle cx="76" cy="65" r="6" />
          <circle cx="80" cy="77" r="4.5" />
        </g>
      )
    case 'hood':
      return (
        <g>
          <path d="M16 84c-3-29 2-51 16-62 9-7 24-7 34 1 13 10 17 31 15 61H70c1-20-3-36-9-45-4 9-7 20-8 33l-7-4c-3-13-8-24-16-30-7 9-9 23-8 46H16Z" fill={color} />
          <path d="M30 38c3-13 15-20 27-16 9 3 14 12 12 22-9 7-28 7-39-6Z" fill="#24251f" opacity=".35" />
        </g>
      )
    case 'opera':
      return (
        <g>
          <path d="M22 48c-2-17 6-28 22-31 18-2 31 8 33 27l-4 12-5-9c-2-11-8-17-15-19-8 9-19 12-27 11l-4 9Z" fill={color} />
          <path d="M20 27c4-15 17-22 32-19 9 2 15 7 18 14-5-3-10-4-16-3-11 1-19 6-25 13l-9-5Z" fill="#B84A32" />
          <path d="M30 15l4-10 6 8M51 10l3-8 5 9M69 16l9-6-2 10" stroke="#C6A15B" strokeWidth="2.2" fill="none" />
          <circle cx="79" cy="47" r="3" fill="#C6A15B" />
        </g>
      )
    case 'bun':
      return (
        <g fill={color}>
          <path d="M22 49c-2-18 7-30 24-32 17-2 30 8 32 25l-3 13-5-11c-3-11-9-17-18-19-9 6-19 8-27 6l-2 18Z" />
          <circle cx="69" cy="17" r="10" />
          <path d="M72 11l15-8-5 12Z" fill="#C6A15B" />
        </g>
      )
    case 'old':
      return (
        <g>
          <path d="M18 44c0-17 9-27 24-29 20-3 36 8 38 28l-2 12-7-10c-2-10-8-16-15-18-10 8-23 10-33 7l-2 10H18Z" fill={color} />
          <path d="M23 18c2-9 10-15 20-15 11 0 20 6 24 16-12-6-29-7-44-1Z" fill="#3A4037" />
          <path d="M33 51c2 20 9 30 17 30 9 0 16-10 18-31-11 7-24 7-35 1Z" fill="#CFC3AC" opacity=".75" />
        </g>
      )
    case 'short':
    default:
      return (
        <g fill={color}>
          <path d="M22 45c-2-16 6-28 24-29 19-1 32 9 33 27l-6 6-3-10c-9-8-23-10-35-4l-7 17-6-7Z" />
        </g>
      )
  }
}

function Brows({ type }: { type: string }) {
  const stroke = INK
  const props = { stroke, strokeWidth: 1.7, strokeLinecap: 'round' as const, fill: 'none' }
  if (type === 'angry') return <g {...props}><path d="M37 46l8 2" /><path d="M64 48l-8-3" /></g>
  if (type === 'sharp') return <g {...props}><path d="M37 46l9 1" /><path d="M64 47l-9 1" /></g>
  if (type === 'cool') return <g {...props}><path d="M37 47h9" /><path d="M64 47h-9" /></g>
  if (type === 'soft') return <g {...props}><path d="M37 46q4 -3 8 0" /><path d="M64 46q-4 -3 -8 0" /></g>
  if (type === 'stubborn') return <g {...props}><path d="M37 47l8-3" /><path d="M64 47l-8-3" /></g>
  return <g {...props}><path d="M37 46q4 -2 8 0" /><path d="M64 46q-4 -2 -8 0" /></g>
}

export default function Portrait({ avatar, name, size = 56, dead = false, speaking = false, className = '' }: Props) {
  const uid = `p-${name}-${avatar.hairStyle}`.replace(/[^a-zA-Z0-9-]/g, '')
  const a = avatar
  return (
    <div className={`portrait ${dead ? 'is-dead' : ''} ${speaking ? 'is-speaking' : ''} ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${name}的画像`}>
        <defs>
          <clipPath id={`clip-${uid}`}><circle cx="50" cy="50" r="48" /></clipPath>
          <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#D9CCB2" />
            <stop offset="1" stopColor="#B8A98B" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#clip-${uid})`}>
          <rect width="100" height="100" fill={`url(#bg-${uid})`} />
          <circle cx="50" cy="52" r="47" fill="none" stroke={INK} strokeOpacity=".12" strokeWidth="8" />
          <path d="M-5 94c15-15 31-16 49-5 20-15 42-10 61 6v15H-5Z" fill={a.robe} />
          <path d="M36 84l14 9 13-9 7 20H29Z" fill={a.accent} opacity=".5" />
          <rect x="43" y="65" width="14" height="18" rx="6" fill={a.skin} />
          <ellipse cx="50" cy="49" rx="20" ry="24" fill={a.skin} />
          <ellipse cx="30" cy="50" rx="3.4" ry="5" fill={a.skin} />
          <ellipse cx="70" cy="50" rx="3.4" ry="5" fill={a.skin} />
          <Hair style={a.hairStyle} color={a.hair} />
          <Brows type={a.brow} />
          <g stroke={INK} strokeWidth="1.8" strokeLinecap="round">
            <path d="M38 52q3 2 6 0" fill="none" />
            <path d="M57 52q3 2 6 0" fill="none" />
            <path d="M50 53l-1 7 4 1" strokeWidth="1.3" fill="none" opacity=".7" />
            <path d="M45 66q5 3 10 0" fill="none" />
          </g>
          <circle cx="41.5" cy="51" r="1.25" fill={INK} />
          <circle cx="58.5" cy="51" r="1.25" fill={INK} />
          {a.hairStyle === 'scholar' && (
            <g fill="none" stroke="#3B3A31" strokeWidth="1.4" opacity=".85">
              <rect x="33" y="48" width="14" height="8" rx="3" />
              <rect x="53" y="48" width="14" height="8" rx="3" />
              <path d="M47 51h6" />
            </g>
          )}
          {a.hairStyle === 'wild' && (
            <path d="M35 70c4 7 25 8 31-1-6 5-24 5-31 1Z" fill={a.hair} opacity=".7" />
          )}
          {a.hairStyle === 'old' && (
            <path d="M39 68q11 8 22 0" stroke="#D0C6B0" strokeWidth="3" fill="none" opacity=".8" />
          )}
          {a.hairStyle === 'opera' && (
            <path d="M31 45q-9 3-9 14 6-8 9-6Z" fill={a.hair} />
          )}
          {a.hairStyle === 'hood' && (
            <path d="M28 80c6-11 15-15 22-15 8 0 17 5 22 15" fill="none" stroke={INK} strokeOpacity=".25" strokeWidth="1.5" />
          )}
          <circle cx="50" cy="50" r="48" fill="none" stroke={INK} strokeOpacity=".24" strokeWidth="1.5" />
        </g>
      </svg>
      {dead && (
        <svg className="portrait-slash" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M17 82L83 18" stroke="#B84A32" strokeWidth="4" strokeLinecap="round" />
          <path d="M20 78L80 22" stroke="#E8DEC4" strokeWidth="1.2" strokeLinecap="round" opacity=".5" />
        </svg>
      )}
    </div>
  )
}
