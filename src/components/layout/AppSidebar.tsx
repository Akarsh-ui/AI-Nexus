import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Heart,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AppView } from '../../types/index.ts';
import { NexusLogoMark, UserAvatarBadge } from '../characters/BotArtwork.tsx';

interface AppSidebarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({
  currentView,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  const { user, logout, theme, updatePreferences, setThemeLocal } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: typeof Home;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'my-chats', label: 'My Chats', icon: MessageSquare },
    { id: 'favorites', label: 'Favorites', icon: Heart },
    { id: 'admin', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'profile', label: 'Profile', icon: UserCircle2 },
  ];

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setThemeLocal(next);
    if (user) {
      try {
        await updatePreferences({ preferences: { theme: next } });
      } catch {
        // Non-blocking
      }
    }
  };

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between p-3">
      <div>
        {/* Brand + Collapse */}
        <div className="flex items-center justify-between px-2 py-2.5 mb-4">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 font-display font-bold text-base tracking-tight whitespace-nowrap cursor-pointer"
          >
            <NexusLogoMark className="w-8 h-8 shrink-0" />
            {(!collapsed || isMobile) && <span>AI Nexus</span>}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-slate-500 dark:text-violet-200/70 hover:bg-indigo-950/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="p-1.5 rounded-lg hover:bg-indigo-950/10 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              currentView === item.id ||
              (item.id === 'dashboard' && currentView === 'chat');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={collapsed && !isMobile ? item.label : undefined}
                className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'text-white shadow-[0_8px_22px_rgba(139,92,246,0.35)]'
                    : 'text-slate-600 dark:text-violet-200/75 hover:text-slate-900 dark:hover:text-white hover:bg-indigo-950/5 dark:hover:bg-white/5'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="sidebarActivePill"
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 -z-10"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0" />
                {(!collapsed || isMobile) && (
                  <span className="truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls & Profile */}
      <div className="space-y-2 pt-4 border-t border-indigo-950/10 dark:border-white/10">
        <button
          type="button"
          onClick={handleToggleTheme}
          title={collapsed && !isMobile ? 'Toggle Theme' : undefined}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-violet-200/80 hover:bg-indigo-950/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="w-4 h-4 text-violet-600 shrink-0" />
          )}
          {(!collapsed || isMobile) && (
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          )}
        </button>

        {user && (
          <button
            type="button"
            onClick={() => handleNavClick('profile')}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-indigo-950/5 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
          >
            <UserAvatarBadge
              profileImage={user.profileImage}
              name={user.name}
              sizeClass="w-8 h-8 text-xs"
            />
            {(!collapsed || isMobile) && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">{user.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-violet-200/60 truncate">
                  {user.role === 'admin' ? 'Administrator' : 'Explorer'}
                </p>
              </div>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={async () => {
            await logout();
            onCloseMobile();
          }}
          title={collapsed && !isMobile ? 'Logout' : undefined}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Glass Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-indigo-950/10 dark:border-white/10 bg-white/75 dark:bg-[#100926]/80 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: -260 }}
            animate={{ x: 0 }}
            exit={{ x: -260 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-64 max-w-[80vw] h-full bg-white dark:bg-[#100926] border-r border-indigo-950/10 dark:border-white/15 shadow-2xl"
          >
            {sidebarContent(true)}
          </motion.aside>
        </div>
      )}
    </>
  );
}

export function WorkspaceTopBar({
  title,
  onOpenMobileMenu,
  onNavigate,
}: {
  title: string;
  onOpenMobileMenu: () => void;
  onNavigate: (view: AppView) => void;
}) {
  const { user } = useAuth();
  return (
    <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-indigo-950/10 dark:border-white/10 bg-white/60 dark:bg-[#0E0721]/60 backdrop-blur-xl flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden p-2 rounded-xl border border-indigo-950/10 dark:border-white/15 bg-white/50 dark:bg-white/5"
        >
          <Menu className="w-4 h-4" />
        </button>
        <span className="font-display font-semibold text-sm sm:text-base truncate">
          {title}
        </span>
      </div>

      <div className="flex items-center gap-4 shrink-0 text-xs sm:text-sm font-medium">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="hidden sm:inline-block text-slate-600 dark:text-violet-200/80 hover:text-violet-600 dark:hover:text-white transition-colors cursor-pointer"
        >
          Universe
        </button>
        <button
          type="button"
          onClick={() => onNavigate('my-chats')}
          className="hidden sm:inline-block text-slate-600 dark:text-violet-200/80 hover:text-violet-600 dark:hover:text-white transition-colors cursor-pointer"
        >
          My Chats
        </button>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="hidden sm:inline-block text-slate-600 dark:text-violet-200/80 hover:text-violet-600 dark:hover:text-white transition-colors cursor-pointer"
        >
          Settings
        </button>
        {user && (
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Open Profile"
            className="cursor-pointer"
          >
            <UserAvatarBadge
              profileImage={user.profileImage}
              name={user.name}
              sizeClass="w-8 h-8 text-xs"
            />
          </button>
        )}
      </div>
    </header>
  );
}
