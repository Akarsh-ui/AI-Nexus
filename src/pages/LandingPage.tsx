import {
  ArrowRight,
  CheckCircle2,
  Compass,
  History,
  Menu,
  MessageSquare,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  BotCharacterIllustration,
  NexusHeroMascot,
  NexusLogoMark,
} from '../components/characters/BotArtwork.tsx';
import { ConfigBanner } from '../components/layout/ConfigBanner.tsx';
import type { ChatbotId } from '../types/index.ts';

interface LandingPageProps {
  onNavigateAuth: (mode: 'login' | 'signup', preselectBot?: ChatbotId) => void;
  onNavigateDashboard: () => void;
  onSelectBotDirect: (botId: ChatbotId) => void;
}

export function LandingPage({
  onNavigateAuth,
  onNavigateDashboard,
  onSelectBotDirect,
}: LandingPageProps) {
  const { user, chatbots } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleBotClick = (botId: ChatbotId) => {
    if (user) {
      onSelectBotDirect(botId);
    } else {
      onNavigateAuth('signup', botId);
    }
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col text-slate-900 dark:text-white">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-indigo-950/10 dark:border-white/10 bg-white/70 dark:bg-[#0B061D]/70 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand */}
          <a
            href="#home"
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            <NexusLogoMark className="w-8 h-8" />
            <span>AI Nexus</span>
          </a>

          {/* Zone 2: Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700 dark:text-violet-100/80">
            <a
              href="#home"
              className="hover:text-violet-600 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#about"
              className="hover:text-violet-600 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href="#features"
              className="hover:text-violet-600 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#explore-bots"
              className="hover:text-violet-600 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Explore Bots
            </a>
            {!user && (
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="hover:text-violet-600 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
            )}
          </nav>

          {/* Zone 3: Single Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (user ? onNavigateDashboard() : onNavigateAuth('signup'))}
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 shadow-[0_0_24px_rgba(168,85,247,0.45)] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{user ? 'Open Dashboard' : 'Sign Up'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-xl border border-indigo-950/15 dark:border-white/15 bg-white/50 dark:bg-white/5"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-indigo-950/10 dark:border-white/10 bg-white/95 dark:bg-[#0D0724]/95 backdrop-blur-xl px-4 py-4 space-y-2">
            <a
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-violet-500/10"
            >
              Home
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-violet-500/10"
            >
              About
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-violet-500/10"
            >
              Features
            </a>
            <a
              href="#explore-bots"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-violet-500/10"
            >
              Explore Bots
            </a>
            <div className="pt-2 flex gap-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateDashboard();
                  }}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-orange-500"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateAuth('login');
                    }}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-indigo-950/15 dark:border-white/20"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateAuth('signup');
                    }}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-orange-500"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <ConfigBanner />

      {/* Hero Section */}
      <section id="home" className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-10 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Hero Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="space-y-3">
              <p className="text-sm sm:text-base font-semibold tracking-wide text-violet-700 dark:text-violet-300">
                Choose. Chat. Explore.
              </p>
              <h1
                style={{ textWrap: 'balance' }}
                className="font-display font-extrabold tracking-tight leading-[1.06] text-[clamp(2.35rem,4.8vw,4rem)]"
              >
                Your World of{' '}
                <span className="bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-500 dark:from-white dark:via-amber-300 dark:to-orange-400 bg-clip-text text-transparent">
                  Specialized AI
                </span>
              </h1>
              <p className="max-w-xl text-base sm:text-lg text-slate-600 dark:text-violet-100/75 leading-relaxed">
                Meet your personal AI experts, each crafted for a unique purpose — from acing exams and debugging code to launching your career, sparking ideas, and mastering English.
              </p>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() =>
                  user ? onNavigateDashboard() : onNavigateAuth('signup')
                }
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 shadow-[0_10px_30px_rgba(236,72,153,0.35)] hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
              >
                <span>{user ? 'Enter AI Universe' : 'Get Started'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#explore-bots"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-semibold border border-indigo-950/15 dark:border-white/20 bg-white/60 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 backdrop-blur-md transition-colors whitespace-nowrap"
              >
                <Compass className="w-4 h-4 text-violet-500 dark:text-cyan-300" />
                <span>Explore Bots</span>
              </a>
            </div>
          </motion.div>

          {/* Right Hero Mascot */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-5 flex items-center justify-center"
          >
            <NexusHeroMascot className="w-full max-w-[380px] sm:max-w-[430px]" />
          </motion.div>
        </div>
      </section>

      {/* Explore the 5 Specialized AI Experts */}
      <section id="explore-bots" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-semibold text-violet-600 dark:text-orange-300 mb-2">
            Specialized Companions
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Five AI Experts. Zero Generic Noise.
          </h2>
          <p className="mt-3 text-slate-600 dark:text-violet-100/75">
            Every companion in AI Nexus operates within its own visual universe and verified domain boundary so you always get focused, high-signal guidance.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {chatbots.map((bot, idx) => (
            <motion.div
              key={bot.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: idx * 0.06 }}
              whileHover={{ y: -6 }}
              className="group relative flex flex-col justify-between rounded-3xl p-5 bg-white/75 dark:bg-[#171033]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 shadow-lg hover:shadow-2xl transition-all"
              style={{
                boxShadow: `0 12px 35px -15px ${bot.accentColors.glow}`,
              }}
            >
              <div>
                <div className="flex justify-center py-3">
                  <BotCharacterIllustration chatbotId={bot.id} className="w-24 h-24" />
                </div>
                <h3 className="font-display text-lg font-bold text-center mt-2">
                  {bot.name}
                </h3>
                <p className="text-xs font-medium text-center text-slate-500 dark:text-violet-200/75 mt-1">
                  {bot.specialization}
                </p>
                <p className="text-xs text-slate-600 dark:text-violet-100/70 mt-3 leading-relaxed text-center">
                  {bot.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleBotClick(bot.id)}
                className={`mt-5 w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r ${bot.accentColors.gradient} shadow-md hover:brightness-110 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`}
              >
                <span>Chat Now</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </motion.div>
          ))}
        </div>
      </section>

      {/* About & Features Section */}
      <section id="features" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-16">
        <div id="about" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 rounded-3xl p-8 bg-white/75 dark:bg-[#171033]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 flex flex-col justify-between">
            <div>
              <p className="text-sm font-semibold text-cyan-600 dark:text-cyan-300">
                About AI Nexus
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-2">
                Crafted for Students, Builders, and Creators
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-violet-100/75 leading-relaxed">
                Instead of one generic chat box for everything, AI Nexus gives you dedicated specialist companions—each equipped with domain-tuned Gemini reasoning, backend topic verification, and persistent conversation history.
              </p>
            </div>
            <ul className="mt-6 space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Backend-enforced domain specialization</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Dedicated character-themed chat rooms</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Saved conversation history, search, rename, and feedback</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="rounded-3xl p-6 bg-white/75 dark:bg-[#171033]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
              <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold">Five Specialized AI Experts</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-violet-100/70 leading-relaxed">
                StudySphere, CodeCraft, CareerPilot, IdeaForge, and LinguaLeap each keep strict focus on their craft and politely guard against off-topic drift.
              </p>
            </div>

            <div className="rounded-3xl p-6 bg-white/75 dark:bg-[#171033]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-300 flex items-center justify-center mb-4">
                <MessageSquare className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold">Real-Time Conversations</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-violet-100/70 leading-relaxed">
                Stream answers live token-by-token with syntax-highlighted code blocks, copy buttons, tables, like/dislike feedback, and one-click regeneration.
              </p>
            </div>

            <div className="rounded-3xl p-6 bg-white/75 dark:bg-[#171033]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
              <div className="w-10 h-10 rounded-xl bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center mb-4">
                <Sliders className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold">Personalized Experience</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-violet-100/70 leading-relaxed">
                Customize bot nicknames, pick your favorite companions, switch smoothly between Dark Cosmic and Light Cosmic modes, and adjust reading sizes.
              </p>
            </div>

            <div className="rounded-3xl p-6 bg-white/75 dark:bg-[#171033]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center mb-4">
                <History className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold">Smart Chat History</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-violet-100/70 leading-relaxed">
                Every conversation is neatly organized per chatbot, auto-titled from your opening question, searchable, renamable, and securely saved to your account.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="mt-auto border-t border-indigo-950/10 dark:border-white/10 bg-white/40 dark:bg-[#080414]/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-violet-200/70">
          <div className="flex items-center gap-2">
            <NexusLogoMark className="w-5 h-5" />
            <span className="font-display font-semibold text-slate-800 dark:text-white">
              AI Nexus
            </span>
            <span aria-hidden="true">·</span>
            <span>Your World of Specialized AI</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#explore-bots" className="hover:text-violet-500 transition-colors">
              Explore Bots
            </a>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="hover:text-violet-500 transition-colors cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('signup')}
              className="hover:text-violet-500 transition-colors cursor-pointer"
            >
              Sign Up
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
