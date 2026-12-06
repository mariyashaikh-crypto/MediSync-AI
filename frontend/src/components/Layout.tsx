import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BrainCircuit,
  Building2,
  Clock,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  X,
} from 'lucide-react';
import type { NavSectionId } from '../types';

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface LayoutProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  criticalCount?: number;
  nearExpiryCount?: number;
  pendingTransfersCount?: number;
  children: React.ReactNode;
}

export function Layout({
  activeSection,
  onSelectSection,
  criticalCount = 0,
  nearExpiryCount = 0,
  pendingTransfersCount = 0,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'facilities', label: 'Healthcare Facilities', icon: Building2 },
    { id: 'inventory', label: 'Medicine Inventory', icon: Package },
    { id: 'stockout', label: 'Stockout Intelligence', icon: AlertTriangle, badge: criticalCount || undefined },
    { id: 'expiry', label: 'Expiry Intelligence', icon: Clock, badge: nearExpiryCount || undefined },
    { id: 'redistribution', label: 'Smart Redistribution', icon: ArrowLeftRight, badge: pendingTransfersCount || undefined },
    { id: 'procurement', label: 'Procurement Planning', icon: ShoppingCart },
    { id: 'ai-intelligence', label: 'AI Decision Intelligence', icon: BrainCircuit },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const activeItem = navItems.find((n) => n.id === activeSection) || navItems[0];

  const handleNavClick = (id: NavSectionId) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-teal-400 ring-1 ring-teal-400/30">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold tracking-tight text-white">MediSync</span>
              <span className="rounded bg-teal-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy-950">
                AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Supply Intelligence</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Platform Modules
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-teal-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-navy-800 text-teal-300 ring-1 ring-white/10'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Status */}
      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-navy-800/80 p-3 ring-1 ring-white/10">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-teal-300">Simulation Prototype</span>
            <span className="inline-flex h-2 w-2 rounded-full bg-teal-400" />
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            Decision-support demo using synthetic data. Not for clinical use.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-navy-900 sm:text-lg">{activeItem.label}</h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                MediSync AI &bull; Healthcare Supply Chain Network
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 md:flex">
              Simulated Prototype &bull; Non-Clinical
            </div>
            <div className="hidden items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 sm:flex">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              Live Network Sync
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">
              MS
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
