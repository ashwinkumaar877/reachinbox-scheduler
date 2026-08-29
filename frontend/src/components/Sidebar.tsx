import React from 'react';
import { LayoutDashboard, Clock, Send, Users, BarChart3, Settings, Mail } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: 'scheduled' | 'sent' | 'senders' | 'search') => void;
  onOpenCompose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, onOpenCompose }) => {
  const navItems = [
    { id: 'scheduled', label: 'Scheduled Emails', icon: Clock },
    { id: 'sent', label: 'Sent & History', icon: Send },
    { id: 'senders', label: 'Sender Accounts', icon: Users },
  ];

  return (
    <aside className="w-64 bg-[#0D0E12] border-r border-[#20222A] flex flex-col justify-between h-screen sticky top-0 flex-shrink-0 text-gray-300">
      <div>
        {/* Brand Header */}
        <div className="h-16 px-6 flex items-center gap-3 border-b border-[#20222A]">
          <div className="w-9 h-9 bg-gradient-to-tr from-indigo-600 to-violet-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Mail className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base tracking-tight">ReachInbox</h1>
            <span className="text-[10px] uppercase font-semibold tracking-wider text-indigo-400">Outbox Labs</span>
          </div>
        </div>

        {/* Compose CTA */}
        <div className="p-4">
          <button
            onClick={onOpenCompose}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-500/25 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            <span className="text-lg leading-none">+</span>
            <span>Compose Email</span>
          </button>
        </div>

        {/* Navigation Menu */}
        <nav className="px-3 py-2 space-y-1">
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            Campaigns & Queues
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#1E1F27] text-white font-semibold border-l-4 border-indigo-500'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-[#15161C]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-gray-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-[#20222A] text-xs text-gray-500 space-y-2">
        <div className="flex items-center justify-between">
          <span>Engine Status</span>
          <span className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            BullMQ Active
          </span>
        </div>
      </div>
    </aside>
  );
};
