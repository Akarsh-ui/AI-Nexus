import { motion } from 'motion/react';

interface CosmicBackgroundProps {
  accentColor?: string;
}

const STARS = [
  { x: '8%', y: '14%', size: 3, delay: 0 },
  { x: '18%', y: '38%', size: 2, delay: 0.7 },
  { x: '28%', y: '18%', size: 2.5, delay: 1.4 },
  { x: '42%', y: '11%', size: 3, delay: 0.4 },
  { x: '56%', y: '24%', size: 2, delay: 1.9 },
  { x: '68%', y: '12%', size: 3.5, delay: 0.9 },
  { x: '82%', y: '20%', size: 2.5, delay: 1.2 },
  { x: '91%', y: '42%', size: 2, delay: 0.3 },
  { x: '14%', y: '76%', size: 2.5, delay: 1.6 },
  { x: '34%', y: '84%', size: 2, delay: 0.8 },
  { x: '76%', y: '78%', size: 3, delay: 1.1 },
  { x: '88%', y: '86%', size: 2.5, delay: 0.5 },
];

export function CosmicBackground({ accentColor }: CosmicBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 transition-colors duration-500 bg-gradient-to-br from-[#F3EEFF] via-[#EAE5FF] to-[#E3F3FF] dark:from-[#070414] dark:via-[#11092B] dark:to-[#190B36]"
    >
      {/* Layered Nebula Glows */}
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.45, 0.65, 0.45] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full blur-[120px] bg-violet-400/25 dark:bg-purple-600/30"
      />
      <motion.div
        animate={{ scale: [1.05, 0.96, 1.05], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        style={accentColor ? { backgroundColor: accentColor, opacity: 0.2 } : undefined}
        className="absolute top-1/4 -right-32 w-[540px] h-[540px] rounded-full blur-[130px] bg-fuchsia-400/25 dark:bg-orange-500/20"
      />
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-44 left-1/3 w-[580px] h-[580px] rounded-full blur-[140px] bg-cyan-400/25 dark:bg-indigo-600/25"
      />

      {/* Floating Cosmic Planets */}
      <motion.div
        animate={{ y: [-8, 8, -8] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden md:block absolute top-24 left-[7%] w-12 h-12 rounded-full bg-gradient-to-br from-violet-400 via-purple-600 to-indigo-900 shadow-[0_0_25px_rgba(139,92,246,0.45)] opacity-60 dark:opacity-80"
      />
      <motion.div
        animate={{ y: [10, -10, 10] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden lg:block absolute top-36 right-[6%] w-16 h-16 rounded-full bg-gradient-to-br from-amber-300 via-orange-500 to-rose-700 shadow-[0_0_32px_rgba(249,115,22,0.4)] opacity-55 dark:opacity-75"
      >
        <div className="absolute inset-x-[-22%] top-1/2 -translate-y-1/2 h-3 rounded-full border border-amber-200/50 rotate-[-18deg]" />
      </motion.div>

      {/* Horizon Planet Arc */}
      <div className="absolute -bottom-[34vw] left-1/2 -translate-x-1/2 w-[110vw] h-[42vw] rounded-[100%] bg-gradient-to-t from-violet-500/15 via-purple-500/10 to-transparent dark:from-fuchsia-700/20 dark:via-violet-900/15 dark:to-transparent border-t border-violet-400/20 dark:border-purple-400/20" />

      {/* Subtle Starfield Particles */}
      {STARS.map((star, idx) => (
        <motion.span
          key={idx}
          animate={{ opacity: [0.2, 0.9, 0.2], scale: [0.9, 1.25, 0.9] }}
          transition={{
            duration: 3.8 + (idx % 3),
            repeat: Infinity,
            delay: star.delay,
            ease: 'easeInOut',
          }}
          style={{
            left: star.x,
            top: star.y,
            width: star.size,
            height: star.size,
          }}
          className="absolute rounded-full bg-indigo-500/40 dark:bg-amber-100/80 shadow-[0_0_8px_rgba(255,255,255,0.6)]"
        />
      ))}
    </div>
  );
}
