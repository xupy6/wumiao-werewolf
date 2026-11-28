import type { RoleKey } from '../types'
import { Eye, FlaskConical, Crosshair, Wheat } from 'lucide-react'

export function WolfMark({ size = 48, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <path d="M17 14l21 17 12-8 12 8 21-17-3 38c-2 17-13 31-30 41-17-10-28-24-30-41L17 14Z" fill="currentColor" />
      <path d="M31 44c4-6 11-6 15-1M69 44c-4-6-11-6-15-1" stroke="#121A17" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M43 63l7 5 7-5" stroke="#121A17" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 68v9" stroke="#121A17" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M27 27l12 9M73 27L61 36" stroke="#121A17" strokeWidth="1.2" opacity=".5" />
      <path d="M37 36l4 3" stroke="#B84A32" strokeWidth="2" strokeLinecap="round" />
      <path d="M63 36l-4 3" stroke="#B84A32" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function MoonMark({ size = 92, eclipse = false }: { size?: number; eclipse?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="moon-body" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#F3E7C9" />
          <stop offset=".62" stopColor="#D8C7A2" />
          <stop offset="1" stopColor="#A8946C" />
        </radialGradient>
        <linearGradient id="moon-rim" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#E6CD94" />
          <stop offset="1" stopColor="#7E6234" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="52" fill="url(#moon-rim)" opacity=".65" />
      <circle cx="60" cy="60" r="48" fill="url(#moon-body)" />
      <circle cx="48" cy="44" r="7" fill="#8D7A57" opacity=".22" />
      <circle cx="76" cy="67" r="11" fill="#8D7A57" opacity=".16" />
      <circle cx="57" cy="82" r="4" fill="#8D7A57" opacity=".18" />
      <circle cx="60" cy="60" r="48" stroke="#937749" strokeWidth=".8" opacity=".7" />
      {eclipse && <circle cx="78" cy="40" r="42" fill="#121A17" opacity=".9" />}
      <path d="M31 58c7-8 15-12 27-13M31 104c22 7 52 2 64-14" stroke="#B84A32" strokeWidth="1.4" strokeLinecap="round" opacity=".65" />
    </svg>
  )
}

export function HomeBackdrop() {
  return (
    <div className="home-scene" aria-hidden="true">
      <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="sky-glow" cx="78%" cy="17%" r="52%">
            <stop offset="0" stopColor="#5F604B" stopOpacity=".55" />
            <stop offset=".52" stopColor="#273429" stopOpacity=".2" />
            <stop offset="1" stopColor="#121A17" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ridge-a" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#29342D" /><stop offset="1" stopColor="#1B241F" />
          </linearGradient>
          <linearGradient id="ridge-b" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#1B2520" /><stop offset="1" stopColor="#121A17" />
          </linearGradient>
          <radialGradient id="moon" cx="35%" cy="28%" r="75%">
            <stop offset="0" stopColor="#F5E9CD" /><stop offset=".7" stopColor="#D9C8A2" /><stop offset="1" stopColor="#A88F63" />
          </radialGradient>
          <filter id="blur-fog"><feGaussianBlur stdDeviation="12" /></filter>
        </defs>
        <rect width="390" height="844" fill="#121A17" />
        <rect width="390" height="844" fill="url(#sky-glow)" />
        <g opacity=".8">
          <circle cx="292" cy="172" r="142" fill="#C6A15B" opacity=".07" />
          <circle cx="292" cy="172" r="105" fill="#C6A15B" opacity=".06" />
        </g>
        <g transform="translate(292 172)">
          <circle r="91" fill="#C6A15B" opacity=".09" />
          <circle r="78" fill="url(#moon)" />
          <circle cx="-24" cy="-22" r="11" fill="#8D7A57" opacity=".17" />
          <circle cx="27" cy="25" r="17" fill="#8D7A57" opacity=".12" />
          <circle cx="-5" cy="44" r="5" fill="#8D7A57" opacity=".14" />
          <path d="M-110 -22C-63 -58 22 -72 85 -33" stroke="#B84A32" strokeWidth="1.3" opacity=".55" fill="none" />
          <path d="M66 -55l7 20M73 -35l-8 18" stroke="#B84A32" strokeWidth="1.1" opacity=".45" />
        </g>
        <path d="M0 560c34-22 64-21 88-8 31-39 66-44 96-22 32-35 90-32 121 4 26-14 58-10 85 13v150H0Z" fill="url(#ridge-b)" opacity=".92" />
        <path d="M0 628c34-40 69-41 100-18 27-36 62-35 92-12 30-28 67-27 97 5 35-20 72-11 101 20v120H0Z" fill="url(#ridge-a)" opacity=".95" />
        <g fill="#0B110E">
          <path d="M38 684l44-25 39 23v26H38Z" />
          <rect x="53" y="696" width="12" height="15" fill="#C6A15B" opacity=".28" />
          <path d="M103 705l57-35 58 34v20h-115Z" />
          <rect x="143" y="705" width="13" height="18" fill="#C6A15B" opacity=".32" />
          <rect x="169" y="704" width="9" height="14" fill="#B84A32" opacity=".28" />
          <path d="M235 686l45-26 48 25v38H235Z" />
          <rect x="271" y="696" width="12" height="17" fill="#C6A15B" opacity=".25" />
          <path d="M0 738l49-20 55 18 27-8v50H0Z" opacity=".8" />
        </g>
        <g stroke="#0A0F0C" strokeWidth="2" opacity=".85">
          <path d="M23 706v-46M23 680l-19-16M23 670l18-18M23 690l-14-9M23 684l16-12" fill="none" />
          <path d="M361 697v-37M361 677l-16-13M361 670l15-14M361 684l-12-8" fill="none" />
        </g>
        <g filter="url(#blur-fog)" opacity=".16" fill="#D9CCB2">
          <ellipse cx="76" cy="702" rx="110" ry="26" />
          <ellipse cx="300" cy="732" rx="140" ry="30" />
        </g>
        <g fill="#C6A15B" opacity=".7">
          <circle cx="68" cy="569" r="1.4" /><circle cx="98" cy="616" r="1" /><circle cx="189" cy="590" r="1.3" />
          <circle cx="322" cy="574" r="1.1" /><circle cx="352" cy="646" r="1.4" /><circle cx="136" cy="658" r="1" />
        </g>
        <g stroke="#C6A15B" opacity=".2" strokeWidth=".7">
          <path d="M54 520l3 3-3 3-3-3Z" /><path d="M338 507l3 3-3 3-3-3Z" />
        </g>
      </svg>
      <div className="fog fog-a" />
      <div className="fog fog-b" />
    </div>
  )
}

export function RoleGlyph({ role, size = 24 }: { role: RoleKey; size?: number }) {
  if (role === 'werewolf') return <WolfMark size={size} />
  if (role === 'seer') return <Eye size={size} strokeWidth={1.5} />
  if (role === 'witch') return <FlaskConical size={size} strokeWidth={1.5} />
  if (role === 'hunter') return <Crosshair size={size} strokeWidth={1.5} />
  return <Wheat size={size} strokeWidth={1.5} />
}

export function Seal({ text, tone = 'red', className = '' }: { text: string; tone?: 'red' | 'gold'; className?: string }) {
  return <span className={`seal seal-${tone} ${className}`}>{text}</span>
}

export function Waveform({ active = false }: { active?: boolean }) {
  return (
    <span className={`waveform ${active ? 'is-active' : ''}`} aria-hidden="true">
      {Array.from({ length: 18 }).map((_, i) => <i key={i} style={{ animationDelay: `${i * 70}ms` }} />)}
    </span>
  )
}
