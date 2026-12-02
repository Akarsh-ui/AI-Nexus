import { motion } from 'motion/react';
import { NexusLogoMark } from '../characters/BotArtwork.tsx';

export function LoadingScreen() {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080516] text-white"
    >
      <div className="relative flex items-center justify-center mb-6">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          className="absolute w-28 h-28 rounded-full border border-violet-500/40 border-t-orange-400"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
          className="absolute w-36 h-36 rounded-full border border-cyan-400/25 border-b-pink-500"
        />
        <motion.div
          animate={{ y: [-4, 4, -4] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <NexusLogoMark className="w-16 h-16" />
        </motion.div>
      </div>
      <h1 className="font-display text-2xl font-bold tracking-tight bg-gradient-to-r from-white via-violet-200 to-orange-300 bg-clip-text text-transparent">
        AI Nexus
      </h1>
      <p className="mt-1.5 text-sm text-violet-300/80">
        Your World of Specialized AI
      </p>
    </motion.div>
  );
}
