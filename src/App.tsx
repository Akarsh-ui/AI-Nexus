import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { CosmicBackground } from './components/cosmic/CosmicBackground.tsx';
import { LoadingScreen } from './components/cosmic/LoadingScreen.tsx';
import { AppSidebar, WorkspaceTopBar } from './components/layout/AppSidebar.tsx';
import { ConfigBanner } from './components/layout/ConfigBanner.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AdminAnalyticsPage } from './pages/AdminAnalyticsPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ChatWorkspacePage } from './pages/ChatWorkspacePage.tsx';
import { ChatsArchivePage } from './pages/ChatsArchivePage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import type { AppView, ChatbotId } from './types/index.ts';

function AppShell() {
  const { user, chatbots, isBooting, getBotDisplayName } = useAuth();
  const [view, setView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [pendingBotId, setPendingBotId] = useState<ChatbotId | null>(null);
  const [selectedBotId, setSelectedBotId] = useState<ChatbotId>('studysphere');
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | undefined
  >(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Redirect cleanly if user logs out while inside protected workspace
  useEffect(() => {
    if (
      !isBooting &&
      !user &&
      view !== 'landing' &&
      view !== 'auth'
    ) {
      setView('landing');
    }
  }, [user, isBooting, view]);

  // Redirect into dashboard or pending bot when authenticated on auth page
  useEffect(() => {
    if (!isBooting && user && view === 'auth') {
      if (pendingBotId) {
        setSelectedBotId(pendingBotId);
        setSelectedConversationId(undefined);
        setPendingBotId(null);
        setView('chat');
      } else {
        setView('dashboard');
      }
    }
  }, [user, isBooting, view, pendingBotId]);

  // Keep default bot aligned with user's preferredChatbot preference when outside chat
  useEffect(() => {
    if (user?.preferences?.preferredChatbot && view !== 'chat') {
      setSelectedBotId(user.preferences.preferredChatbot);
      setSelectedConversationId(undefined);
    }
  }, [user?.preferences?.preferredChatbot, view]);

  const activeBot =
    view === 'chat'
      ? chatbots.find((b) => b.id === selectedBotId)
      : undefined;

  const openAuth = (mode: 'login' | 'signup', preselectBot?: ChatbotId) => {
    setAuthMode(mode);
    setPendingBotId(preselectBot || null);
    setView('auth');
  };

  const openBotChat = (botId: ChatbotId, conversationId?: string) => {
    setSelectedBotId(botId);
    setSelectedConversationId(conversationId);
    setView('chat');
  };

  const workspaceTitleMap: Record<AppView, string> = {
    landing: 'AI Nexus',
    auth: 'Authentication',
    dashboard: 'AI Expert Universe',
    chat: activeBot
      ? `${getBotDisplayName(activeBot)} — ${activeBot.specialization}`
      : 'Chat',
    'my-chats': 'My Chats',
    favorites: 'Favorite Experts',
    settings: 'Settings',
    profile: 'Profile',
    admin: 'Admin Analytics',
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      <CosmicBackground accentColor={activeBot?.accentColors.primary} />

      <AnimatePresence>{isBooting && <LoadingScreen />}</AnimatePresence>

      {!user || view === 'landing' || view === 'auth' ? (
        view === 'auth' ? (
          <AuthPage
            initialMode={authMode}
            onBackHome={() => setView('landing')}
            onSuccess={() => {
              if (pendingBotId) {
                setSelectedBotId(pendingBotId);
                setPendingBotId(null);
                setView('chat');
              } else {
                setView('dashboard');
              }
            }}
          />
        ) : (
          <LandingPage
            onNavigateAuth={openAuth}
            onNavigateDashboard={() => setView('dashboard')}
            onSelectBotDirect={(botId) => openBotChat(botId)}
          />
        )
      ) : (
        <div className="relative z-10 flex h-screen overflow-hidden text-slate-900 dark:text-white">
          <AppSidebar
            currentView={view}
            onNavigate={(next) => {
              setView(next);
            }}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <WorkspaceTopBar
              title={workspaceTitleMap[view]}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onNavigate={(next) => setView(next)}
            />

            <ConfigBanner />

            <main
              className={`flex-1 min-h-0 ${
                view === 'chat' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'
              }`}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${view}-${view === 'chat' ? selectedBotId : ''}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={view === 'chat' ? 'flex-1 flex flex-col min-h-0' : ''}
                >
                  {view === 'dashboard' && (
                    <DashboardPage onSelectBot={openBotChat} />
                  )}
                  {view === 'chat' && (
                    <ChatWorkspacePage
                      chatbotId={selectedBotId}
                      initialConversationId={selectedConversationId}
                      onBackToDashboard={() => setView('dashboard')}
                      onSwitchChatbot={(nextId) => openBotChat(nextId)}
                    />
                  )}
                  {(view === 'my-chats' || view === 'favorites') && (
                    <ChatsArchivePage
                      mode={view}
                      onOpenChat={openBotChat}
                    />
                  )}
                  {view === 'settings' && (
                    <SettingsPage onOpenChat={openBotChat} />
                  )}
                  {view === 'profile' && (
                    <ProfilePage onOpenChat={openBotChat} />
                  )}
                  {view === 'admin' && <AdminAnalyticsPage />}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </MotionConfig>
  );
}
