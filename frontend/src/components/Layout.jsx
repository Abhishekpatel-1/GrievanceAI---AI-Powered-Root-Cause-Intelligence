import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSearch,
  FileText,
  Brain,
  MapPin,
  Lightbulb,
  Building2,
  Activity,
  LogOut,
  Menu,
  X,
  Shield,
  ChevronRight,
} from 'lucide-react';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/analyze', label: 'Analyze Complaint', icon: FileSearch },
  { path: '/complaints', label: 'Complaint Explorer', icon: FileText },
  { path: '/root-causes', label: 'Root Cause Intelligence', icon: Brain },
  { path: '/geography', label: 'Geographical Analytics', icon: MapPin },
  { path: '/recommendations', label: 'AI Recommendations', icon: Lightbulb },
  { path: '/departments', label: 'Department Management', icon: Building2 },
  { path: '/interventions', label: 'Intervention Tracking', icon: Activity },
];

export default function Layout({ user, onLogout, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.path === '/'
        ? location.pathname === '/' || location.pathname === '/dashboard'
        : location.pathname.startsWith(item.path)
    ) || NAV_ITEMS[0];

  const userInitials =
    user?.avatar ||
    (user?.name
      ? user.name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase()
      : 'AD');

  return (
    <div className="min-h-screen flex bg-surface text-slate-800">
      {/* Mobile backdrop overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy text-white flex flex-col transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-auto lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-royal to-teal flex items-center justify-center shadow-lg shadow-blue-900/40">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white leading-tight">
                GrievanceAI
              </h1>
              <p className="text-[11px] font-medium text-teal tracking-wide uppercase">
                GovTech Intelligence
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto sidebar-scroll px-3 py-4 space-y-1">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Analytics & Operations
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isDashboard =
              item.path === '/' &&
              (location.pathname === '/' || location.pathname === '/dashboard');

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => {
                  const active = isActive || isDashboard;
                  return `group flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                    active
                      ? 'bg-royal text-white shadow-md shadow-blue-950/40'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`;
                }}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom User Profile & Logout */}
        <div className="p-4 border-t border-white/10 bg-black/15">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-teal/20 border border-teal/40 flex items-center justify-center text-teal font-semibold text-xs shrink-0">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {user?.name || user?.username || 'Administrator'}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {user?.role || 'State Officer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-white/10 hover:bg-red-500/20 hover:text-red-200 border border-white/10 transition-all duration-200"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-200 px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-navy truncate">
                {currentNav.label}
              </h2>
              <p className="text-xs text-slate-500 hidden sm:block">
                AI-Powered Root Cause Intelligence & Repeat-Complaint Prevention
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal/10 border border-teal/20 text-teal-700 text-xs font-medium">
              <Shield className="w-3.5 h-3.5 text-teal" />
              <span className="text-navy">Human-in-the-Loop Active</span>
            </div>

            <div className="flex items-center gap-2.5 pl-2 sm:border-l border-gray-200">
              <div className="hidden sm:block text-right">
                <p className="text-xs font-semibold text-navy leading-none">
                  {user?.name || user?.username || 'Admin'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {user?.department || 'State Grievance Cell'}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-navy to-royal text-white flex items-center justify-center text-xs font-bold shadow-sm">
                {userInitials}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-x-hidden animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
