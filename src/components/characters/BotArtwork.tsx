import { motion } from 'motion/react';
import type { ChatbotId } from '../../types/index.ts';

export function NexusLogoMark({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nexusPlanetGrad" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id="nexusRingGrad" x1="4" y1="38" x2="60" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="50%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="18" fill="url(#nexusPlanetGrad)" />
      <ellipse
        cx="32"
        cy="32"
        rx="28"
        ry="9"
        transform="rotate(-22 32 32)"
        stroke="url(#nexusRingGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="25" cy="24" r="4" fill="white" fillOpacity="0.35" />
    </svg>
  );
}

export function NexusHeroMascot({ className = 'w-full max-w-[420px]' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [-8, 8, -8] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      className={`relative select-none ${className}`}
    >
      <svg viewBox="0 0 360 360" fill="none" className="w-full h-auto drop-shadow-[0_20px_50px_rgba(139,92,246,0.45)]">
        <defs>
          <radialGradient id="heroGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#F97316" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#090617" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="orbitRing" x1="30" y1="260" x2="330" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
          <linearGradient id="botShell" x1="120" y1="90" x2="240" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#E9D5FF" />
            <stop offset="100%" stopColor="#C4B5FD" />
          </linearGradient>
          <linearGradient id="visorGrad" x1="130" y1="115" x2="230" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="starGrad" x1="60" y1="70" x2="110" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        <circle cx="180" cy="180" r="160" fill="url(#heroGlow)" />

        {/* Back Orbital Ring */}
        <ellipse
          cx="180"
          cy="195"
          rx="145"
          ry="44"
          transform="rotate(-18 180 195)"
          stroke="url(#orbitRing)"
          strokeWidth="5"
          strokeOpacity="0.7"
        />

        {/* Thruster Flame */}
        <motion.path
          animate={{ scaleY: [0.9, 1.15, 0.9], opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          style={{ transformOrigin: '180px 265px' }}
          d="M162 260 L180 315 L198 260 Z"
          fill="#F97316"
        />
        <path d="M170 260 L180 295 L190 260 Z" fill="#FDE047" />

        {/* Robot Body */}
        <rect x="136" y="185" width="88" height="78" rx="30" fill="url(#botShell)" />
        <rect x="155" y="205" width="50" height="34" rx="12" fill="#312E81" fillOpacity="0.18" />
        <circle cx="180" cy="222" r="10" fill="#8B5CF6" />
        <circle cx="180" cy="222" r="5" fill="#38BDF8" />

        {/* Left Arm Reaching for Star */}
        <path d="M140 202 C110 185 96 155 96 135" stroke="url(#botShell)" strokeWidth="20" strokeLinecap="round" />
        <circle cx="96" cy="133" r="12" fill="#DDD6FE" />

        {/* Right Arm */}
        <path d="M220 204 C244 218 250 236 244 252" stroke="url(#botShell)" strokeWidth="20" strokeLinecap="round" />
        <circle cx="244" cy="252" r="11" fill="#DDD6FE" />

        {/* Glowing Star */}
        <motion.g
          animate={{ rotate: [-6, 6, -6], scale: [1, 1.08, 1] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '86px 96px' }}
        >
          <path
            d="M86 64 L94 84 L116 86 L99 100 L104 122 L86 110 L68 122 L73 100 L56 86 L78 84 Z"
            fill="url(#starGrad)"
          />
        </motion.g>

        {/* Robot Head */}
        <rect x="116" y="88" width="128" height="96" rx="44" fill="url(#botShell)" />
        {/* Headphones / Ear Pods */}
        <rect x="104" y="120" width="16" height="36" rx="8" fill="#8B5CF6" />
        <rect x="240" y="120" width="16" height="36" rx="8" fill="#EC4899" />
        {/* Visor */}
        <rect x="130" y="106" width="100" height="60" rx="26" fill="url(#visorGrad)" />
        {/* Expressive Happy Eyes */}
        <motion.path
          animate={{ scaleY: [1, 0.2, 1] }}
          transition={{ duration: 4, repeat: Infinity, repeatDelay: 3 }}
          style={{ transformOrigin: '160px 134px' }}
          d="M148 136 Q158 122 168 136"
          stroke="#38BDF8"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <motion.path
          animate={{ scaleY: [1, 0.2, 1] }}
          transition={{ duration: 4, repeat: Infinity, repeatDelay: 3 }}
          style={{ transformOrigin: '202px 134px' }}
          d="M192 136 Q202 122 212 136"
          stroke="#38BDF8"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Smile */}
        <path d="M168 150 Q180 158 192 150" stroke="#F472B6" strokeWidth="4" strokeLinecap="round" />

        {/* Small Floating Planets */}
        <circle cx="295" cy="110" r="14" fill="#F97316" fillOpacity="0.85" />
        <circle cx="66" cy="238" r="10" fill="#38BDF8" fillOpacity="0.85" />
      </svg>
    </motion.div>
  );
}

export function BotCharacterIllustration({
  chatbotId,
  className = 'w-28 h-28',
  animate = true,
}: {
  chatbotId: ChatbotId;
  className?: string;
  animate?: boolean;
}) {
  const wrapperProps = animate
    ? {
        animate: { y: [-4, 4, -4] },
        transition: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' as const },
      }
    : {};

  return (
    <motion.div {...wrapperProps} className={`select-none ${className}`}>
      {chatbotId === 'studysphere' && (
        <svg viewBox="0 0 140 140" fill="none" className="w-full h-full drop-shadow-[0_12px_24px_rgba(139,92,246,0.45)]">
          <defs>
            <linearGradient id="owlBody" x1="35" y1="30" x2="105" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A78BFA" />
              <stop offset="100%" stopColor="#6D28D9" />
            </linearGradient>
            <linearGradient id="owlBelly" x1="50" y1="65" x2="90" y2="115" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5F3FF" />
              <stop offset="100%" stopColor="#DDD6FE" />
            </linearGradient>
          </defs>
          {/* Graduation Cap */}
          <path d="M70 12 L108 26 L70 40 L32 26 Z" fill="#1E1B4B" stroke="#C4B5FD" strokeWidth="2" />
          <path d="M98 30 V48" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
          <circle cx="98" cy="50" r="3.5" fill="#FACC15" />
          {/* Owl Body */}
          <ellipse cx="70" cy="78" rx="34" ry="38" fill="url(#owlBody)" />
          <ellipse cx="70" cy="88" rx="22" ry="24" fill="url(#owlBelly)" />
          {/* Wings */}
          <ellipse cx="36" cy="82" rx="10" ry="20" transform="rotate(14 36 82)" fill="#7C3AED" />
          <ellipse cx="104" cy="82" rx="10" ry="20" transform="rotate(-14 104 82)" fill="#7C3AED" />
          {/* Eyes */}
          <circle cx="55" cy="60" r="13" fill="#FFF" stroke="#4C1D95" strokeWidth="2.5" />
          <circle cx="85" cy="60" r="13" fill="#FFF" stroke="#4C1D95" strokeWidth="2.5" />
          <circle cx="56" cy="60" r="6" fill="#1E1B4B" />
          <circle cx="84" cy="60" r="6" fill="#1E1B4B" />
          <circle cx="58" cy="58" r="2" fill="#FFF" />
          <circle cx="86" cy="58" r="2" fill="#FFF" />
          {/* Beak */}
          <path d="M64 68 L76 68 L70 76 Z" fill="#F59E0B" />
          {/* Glowing Open Book */}
          <path d="M40 96 Q55 90 70 98 Q85 90 100 96 L96 118 Q83 112 70 118 Q57 112 44 118 Z" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
          <path d="M70 98 V118" stroke="#D97706" strokeWidth="2" />
        </svg>
      )}

      {chatbotId === 'codecraft' && (
        <svg viewBox="0 0 140 140" fill="none" className="w-full h-full drop-shadow-[0_12px_24px_rgba(249,115,22,0.45)]">
          <defs>
            <linearGradient id="codeBotBody" x1="30" y1="25" x2="110" y2="115" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF7ED" />
              <stop offset="100%" stopColor="#FED7AA" />
            </linearGradient>
            <linearGradient id="codeBotAccent" x1="30" y1="30" x2="110" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
          {/* Headset Arc */}
          <path d="M32 60 C32 28 108 28 108 60" stroke="#F97316" strokeWidth="6" strokeLinecap="round" />
          <rect x="24" y="52" width="12" height="24" rx="6" fill="url(#codeBotAccent)" />
          <rect x="104" y="52" width="12" height="24" rx="6" fill="url(#codeBotAccent)" />
          {/* Head */}
          <rect x="34" y="34" width="72" height="54" rx="22" fill="url(#codeBotBody)" />
          <rect x="42" y="44" width="56" height="34" rx="14" fill="#0F172A" />
          {/* Cyan Glowing Eyes */}
          <circle cx="57" cy="61" r="6" fill="#22D3EE" />
          <circle cx="83" cy="61" r="6" fill="#22D3EE" />
          <circle cx="59" cy="59" r="2" fill="#FFF" />
          <circle cx="85" cy="59" r="2" fill="#FFF" />
          {/* Laptop */}
          <rect x="30" y="88" width="80" height="36" rx="8" fill="#1E293B" stroke="#FB923C" strokeWidth="2" />
          <text x="70" y="111" textAnchor="middle" fill="#38BDF8" fontSize="16" fontWeight="700" fontFamily="monospace">
            &lt;/&gt;
          </text>
        </svg>
      )}

      {chatbotId === 'careerpilot' && (
        <svg viewBox="0 0 140 140" fill="none" className="w-full h-full drop-shadow-[0_12px_24px_rgba(236,72,153,0.45)]">
          <defs>
            <linearGradient id="rocketHull" x1="40" y1="16" x2="100" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDF2F8" />
              <stop offset="55%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#BE185D" />
            </linearGradient>
          </defs>
          {/* Exhaust */}
          <path d="M58 102 L70 132 L82 102 Z" fill="#F97316" />
          <path d="M63 102 L70 122 L77 102 Z" fill="#FDE047" />
          {/* Fins */}
          <path d="M48 78 L28 104 L50 98 Z" fill="#DB2777" />
          <path d="M92 78 L112 104 L90 98 Z" fill="#DB2777" />
          {/* Rocket Body */}
          <path d="M70 14 C94 34 96 78 86 104 H54 C44 78 46 34 70 14 Z" fill="url(#rocketHull)" />
          {/* Window */}
          <circle cx="70" cy="56" r="14" fill="#1E1B4B" stroke="#FBCFE8" strokeWidth="3" />
          <circle cx="66" cy="52" r="4" fill="#38BDF8" fillOpacity="0.8" />
          {/* Stars */}
          <circle cx="28" cy="36" r="3" fill="#FDE047" />
          <circle cx="112" cy="44" r="2.5" fill="#F9A8D4" />
          <circle cx="104" cy="24" r="2" fill="#FFF" />
        </svg>
      )}

      {chatbotId === 'ideaforge' && (
        <svg viewBox="0 0 140 140" fill="none" className="w-full h-full drop-shadow-[0_12px_24px_rgba(245,158,11,0.45)]">
          <defs>
            <radialGradient id="bulbGlow" cx="50%" cy="42%" r="50%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="65%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#EA580C" />
            </radialGradient>
          </defs>
          {/* Light Rays */}
          <path d="M70 10 V20 M28 32 L36 40 M112 32 L104 40 M18 68 H28 M112 68 H122" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
          {/* Glass Bulb */}
          <path
            d="M70 26 C46 26 34 44 34 62 C34 78 46 86 52 98 H88 C94 86 106 78 106 62 C106 44 94 26 70 26 Z"
            fill="url(#bulbGlow)"
          />
          {/* Filament */}
          <path d="M58 66 L64 56 L70 66 L76 56 L82 66" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M62 98 V74 M78 98 V74" stroke="#FFFBEB" strokeWidth="2.5" strokeOpacity="0.8" />
          {/* Base */}
          <rect x="52" y="100" width="36" height="8" rx="4" fill="#94A3B8" />
          <rect x="56" y="110" width="28" height="8" rx="4" fill="#64748B" />
          <path d="M62 118 H78 L74 126 H66 Z" fill="#475569" />
        </svg>
      )}

      {chatbotId === 'lingualeap' && (
        <svg viewBox="0 0 140 140" fill="none" className="w-full h-full drop-shadow-[0_12px_24px_rgba(6,182,212,0.45)]">
          <defs>
            <linearGradient id="globeGrad" x1="25" y1="25" x2="105" y2="115" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
          </defs>
          {/* Globe */}
          <circle cx="64" cy="74" r="38" fill="url(#globeGrad)" />
          <ellipse cx="64" cy="74" rx="18" ry="38" stroke="#E0F2FE" strokeWidth="2" strokeOpacity="0.65" />
          <path d="M26 74 H102 M32 54 H96 M32 94 H96" stroke="#E0F2FE" strokeWidth="2" strokeOpacity="0.6" />
          {/* Speech Bubble 1 */}
          <rect x="74" y="24" width="48" height="30" rx="12" fill="#FACC15" />
          <path d="M84 54 L78 64 L94 54 Z" fill="#FACC15" />
          <circle cx="88" cy="39" r="2.8" fill="#1E293B" />
          <circle cx="98" cy="39" r="2.8" fill="#1E293B" />
          <circle cx="108" cy="39" r="2.8" fill="#1E293B" />
          {/* Speech Bubble 2 */}
          <rect x="18" y="28" width="38" height="24" rx="10" fill="#818CF8" />
          <path d="M40 52 L48 60 L48 52 Z" fill="#818CF8" />
          <path d="M27 40 H47" stroke="#FFF" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
    </motion.div>
  );
}

export const AVATAR_PRESETS = [
  { id: 'cosmic-explorer', label: 'Cosmic Explorer', gradient: 'from-violet-500 to-fuchsia-500', initials: 'CE' },
  { id: 'stellar-owl', label: 'Stellar Scholar', gradient: 'from-purple-500 to-indigo-500', initials: 'SS' },
  { id: 'cyber-coder', label: 'Cyber Builder', gradient: 'from-orange-500 to-rose-500', initials: 'CB' },
  { id: 'nova-pilot', label: 'Nova Pilot', gradient: 'from-pink-500 to-violet-500', initials: 'NP' },
  { id: 'lumina-spark', label: 'Lumina Creator', gradient: 'from-amber-400 to-orange-500', initials: 'LC' },
  { id: 'aero-linguist', label: 'Aero Linguist', gradient: 'from-cyan-400 to-teal-500', initials: 'AL' },
];

export function UserAvatarBadge({
  profileImage,
  name,
  sizeClass = 'w-9 h-9 text-xs',
}: {
  profileImage?: string;
  name?: string;
  sizeClass?: string;
}) {
  if (profileImage && /^https?:\/\//i.test(profileImage)) {
    return (
      <img
        src={profileImage}
        alt={name || 'User avatar'}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover border border-white/25 shrink-0`}
      />
    );
  }

  const preset = AVATAR_PRESETS.find((p) => p.id === profileImage) || AVATAR_PRESETS[0];
  const displayInitials =
    name && name.trim()
      ? name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase())
          .join('')
      : preset.initials;

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br ${preset.gradient} text-white font-display font-bold flex items-center justify-center shadow-md border border-white/25 shrink-0 select-none`}
    >
      {displayInitials}
    </div>
  );
}
