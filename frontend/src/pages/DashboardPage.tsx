import React, { useState, useEffect, useCallback } from 'react';
import { Plus, RefreshCw, LogOut, Mail, Clock, Send, AlertCircle, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useScheduledEmails, useSentEmails } from '../hooks/useEmails';
import { emailsApi } from '../api/emails.api';
import { sendersApi } from '../api/senders.api';
import { Sidebar } from '../components/Sidebar';
import { ComposeModal } from '../components/ComposeModal';
import { AddSenderModal } from '../components/AddSenderModal';
import { SlackStatusWidget } from '../components/SlackStatus';
import { StatusBadge } from '../components/StatusBadge';
import { Pagination } from '../components/Pagination';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { SearchBar } from '../components/SearchBar';
import { formatDate } from '../utils/format';
import type { Email, Sender, ScheduleEmailResponse } from '../types';
import toast from 'react-hot-toast';

type Tab = 'scheduled' | 'sent' | 'senders' | 'search';

export const DashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('scheduled');
  const [showCompose, setShowCompose] = useState(false);
  const [showAddSender, setShowAddSender] = useState(false);

  const scheduled = useScheduledEmails();
  const sent = useSentEmails();
  const [senders, setSenders] = useState<Sender[]>([]);
  const [sendersLoading, setSendersLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Email[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);

  const fetchSenders = useCallback(async () => {
    setSendersLoading(true);
    try {
      const list = await sendersApi.list();
      setSenders(list);
    } catch {
      // quiet fail
    } finally {
      setSendersLoading(false);
    }
  }, []);

  useEffect(() => { scheduled.fetch(); fetchSenders(); }, []);
  useEffect(() => { if (activeTab === 'sent') sent.fetch(); }, [activeTab]);
  useEffect(() => { if (activeTab === 'senders') fetchSenders(); }, [activeTab]);

  const handleSearch = useCallback(async (q: string) => {
    setSearchQuery(q);
    if (!q) { setSearchResults([]); setSearchTotal(0); return; }
    setActiveTab('search');
    setSearchLoading(true);
    try {
      const { emails, total } = await emailsApi.search(q);
      setSearchResults(emails);
      setSearchTotal(total);
    } catch {
      toast.error('Search failed');
    } finally {
      setSearchLoading(false);
    }
  }, []);

  const handleScheduled = (_result: ScheduleEmailResponse) => {
    setShowCompose(false);
    scheduled.fetch(1);
  };

  const totalScheduledCount = scheduled.pagination?.total || 0;
  const totalSentCount = sent.pagination?.total || 0;

  return (
    <div className="flex min-h-screen bg-[#090A0D] text-gray-100 font-sans">
      {/* Figma Dark Left Sidebar */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} onOpenCompose={() => setShowCompose(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Navbar */}
        <header className="h-16 bg-[#0D0E12] border-b border-[#20222A] px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="w-96">
            <SearchBar onSearch={handleSearch} placeholder="Search emails by recipient, subject, or content..." />
          </div>

          <div className="flex items-center gap-4">
            <SlackStatusWidget />

            <div className="h-6 w-[1px] bg-[#20222A]" />

            {/* Profile Menu */}
            <div className="flex items-center gap-3">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-8 h-8 rounded-full border border-indigo-500/30 object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-indigo-600/20 text-indigo-400 font-semibold text-xs flex items-center justify-center border border-indigo-500/30">
                  {user?.name?.[0]?.toUpperCase()}
                </div>
              )}
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-white leading-tight">{user?.name}</p>
                <p className="text-[10px] text-gray-400 leading-tight truncate max-w-[140px]">{user?.email}</p>
              </div>
              <button
                onClick={logout}
                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-[#1C1D24] rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <main className="flex-1 p-8 overflow-y-auto">
          {/* Top Banner & Stats Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-[#121319] border border-[#20222A] p-5 rounded-2xl">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Scheduled Queue</span>
                <Clock className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-bold text-white">{totalScheduledCount}</div>
              <p className="text-[11px] text-gray-500 mt-1">Pending BullMQ dispatch</p>
            </div>

            <div className="bg-[#121319] border border-[#20222A] p-5 rounded-2xl">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Sent Emails</span>
                <Send className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-white">{totalSentCount}</div>
              <p className="text-[11px] text-gray-500 mt-1">Delivered via Ethereal SMTP</p>
            </div>

            <div className="bg-[#121319] border border-[#20222A] p-5 rounded-2xl">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Active Senders</span>
                <Mail className="w-4 h-4 text-violet-400" />
              </div>
              <div className="text-2xl font-bold text-white">{senders.length}</div>
              <p className="text-[11px] text-gray-500 mt-1">Configured SMTP accounts</p>
            </div>

            <div className="bg-[#121319] border border-[#20222A] p-5 rounded-2xl">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Hourly Rate Limit</span>
                <AlertCircle className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-bold text-white">200 / hr</div>
              <p className="text-[11px] text-gray-500 mt-1">Redis Lua atomic counter</p>
            </div>
          </div>

          {/* Section Heading */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight capitalize">
                {activeTab === 'scheduled' && 'Scheduled Campaign Queue'}
                {activeTab === 'sent' && 'Sent Email History'}
                {activeTab === 'senders' && 'Sender SMTP Accounts'}
                {activeTab === 'search' && `Search Results for "${searchQuery}"`}
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                {activeTab === 'scheduled' && 'Emails queued for delayed dispatch via BullMQ and Redis persistence.'}
                {activeTab === 'sent' && 'Log of delivered or permanently failed email attempts.'}
                {activeTab === 'senders' && 'Managed SMTP credentials for outbound email campaigns.'}
              </p>
            </div>

            {activeTab === 'senders' && (
              <button
                onClick={() => setShowAddSender(true)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" /> Add Sender Account
              </button>
            )}
          </div>

          {/* Table Container Card */}
          <div className="bg-[#121319] border border-[#20222A] rounded-2xl overflow-hidden shadow-2xl">
            {activeTab === 'scheduled' && (
              <DarkEmailTable
                emails={scheduled.emails}
                loading={scheduled.loading}
                error={scheduled.error}
                pagination={scheduled.pagination}
                onPageChange={scheduled.fetch}
                onRefresh={() => scheduled.fetch(scheduled.pagination?.page)}
                columns={['recipient', 'subject', 'scheduledAt', 'status']}
                emptyTitle="No scheduled emails in queue"
                emptyDescription="Click 'Compose Email' in the left sidebar to schedule your first email campaign."
              />
            )}

            {activeTab === 'sent' && (
              <DarkEmailTable
                emails={sent.emails}
                loading={sent.loading}
                error={sent.error}
                pagination={sent.pagination}
                onPageChange={sent.fetch}
                onRefresh={() => sent.fetch(sent.pagination?.page)}
                columns={['recipient', 'subject', 'sentAt', 'status']}
                emptyTitle="No sent emails yet"
                emptyDescription="Delivered emails will automatically appear here once dispatched."
              />
            )}

            {activeTab === 'senders' && (
              <SendersTable senders={senders} loading={sendersLoading} onRefresh={fetchSenders} />
            )}

            {activeTab === 'search' && (
              <DarkSearchResultsTable emails={searchResults} loading={searchLoading} total={searchTotal} query={searchQuery} />
            )}
          </div>
        </main>
      </div>

      {showCompose && <ComposeModal onClose={() => setShowCompose(false)} onScheduled={handleScheduled} />}
      {showAddSender && <AddSenderModal onClose={() => setShowAddSender(false)} onCreated={() => { setShowAddSender(false); fetchSenders(); }} />}
    </div>
  );
};

// ---- Dark Theme Email Table ----

interface DarkEmailTableProps {
  emails: Email[];
  loading: boolean;
  error: string | null;
  pagination: import('../types').Pagination | null;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  columns: ('recipient' | 'subject' | 'scheduledAt' | 'sentAt' | 'status')[];
  emptyTitle: string;
  emptyDescription: string;
}

const DarkEmailTable: React.FC<DarkEmailTableProps> = ({
  emails, loading, error, pagination, onPageChange, onRefresh, columns, emptyTitle, emptyDescription,
}) => {
  const colLabels: Record<string, string> = {
    recipient: 'Recipient',
    subject: 'Subject',
    scheduledAt: 'Scheduled Time',
    sentAt: 'Sent Time',
    status: 'Status',
  };

  return (
    <div>
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#20222A] bg-[#16171F]">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          {pagination ? `${pagination.total} Total Entries` : 'Loading...'}
        </span>
        <button onClick={onRefresh} className="p-1 text-gray-400 hover:text-indigo-400 transition-colors" title="Refresh">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && <div className="px-6 py-3 bg-red-950/50 border-b border-red-800/40 text-red-300 text-xs">{error}</div>}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#20222A] text-[11px] font-semibold text-gray-400 uppercase tracking-wider bg-[#101116]">
              {columns.map((col) => (
                <th key={col} className="px-6 py-3.5">{colLabels[col]}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1C1D26]">
            {loading ? (
              <TableSkeleton rows={5} />
            ) : emails.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={emptyTitle} description={emptyDescription} />
                </td>
              </tr>
            ) : (
              emails.map((email) => (
                <tr key={email.id} className="hover:bg-[#161720] transition-colors text-sm">
                  {columns.map((col) => (
                    <td key={col} className="px-6 py-4">
                      {col === 'status' ? (
                        <StatusBadge status={email.status} />
                      ) : col === 'recipient' ? (
                        <span className="font-medium text-white">{email.recipient}</span>
                      ) : col === 'subject' ? (
                        <span className="text-gray-300 truncate max-w-xs block">{email.subject}</span>
                      ) : (
                        <span className="text-gray-400 text-xs">{formatDate(email[col] as string)}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && <Pagination pagination={pagination} onPageChange={onPageChange} />}
    </div>
  );
};

// ---- Senders Table ----

const SendersTable: React.FC<{ senders: Sender[]; loading: boolean; onRefresh: () => void }> = ({ senders, loading, onRefresh }) => (
  <div>
    <div className="flex items-center justify-between px-6 py-4 border-b border-[#20222A] bg-[#16171F]">
      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{senders.length} Configured Senders</span>
      <button onClick={onRefresh} className="p-1 text-gray-400 hover:text-indigo-400"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#20222A] text-[11px] font-semibold text-gray-400 uppercase tracking-wider bg-[#101116]">
            <th className="px-6 py-3.5">Name</th>
            <th className="px-6 py-3.5">Email Address</th>
            <th className="px-6 py-3.5">SMTP Server</th>
            <th className="px-6 py-3.5">Port</th>
            <th className="px-6 py-3.5">Added Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1C1D26]">
          {loading ? (
            <TableSkeleton rows={3} />
          ) : senders.length === 0 ? (
            <tr><td colSpan={5}><EmptyState title="No sender accounts" description="Add an SMTP sender account to send email campaigns." /></td></tr>
          ) : (
            senders.map((s) => (
              <tr key={s.id} className="hover:bg-[#161720] text-sm">
                <td className="px-6 py-4 font-medium text-white">{s.name}</td>
                <td className="px-6 py-4 text-indigo-400">{s.email}</td>
                <td className="px-6 py-4 text-gray-300 font-mono text-xs">{s.smtpHost}</td>
                <td className="px-6 py-4 text-gray-400 text-xs">{s.smtpPort}</td>
                <td className="px-6 py-4 text-gray-400 text-xs">{formatDate(s.createdAt)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

// ---- Dark Search Results Table ----

const DarkSearchResultsTable: React.FC<{ emails: Email[]; loading: boolean; total: number; query: string }> = ({ emails, loading, total, query }) => (
  <div>
    <div className="px-6 py-4 border-b border-[#20222A] bg-[#16171F]">
      <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider">{loading ? 'Searching Elasticsearch...' : `${total} hits for "${query}"`}</span>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-[#20222A] text-[11px] font-semibold text-gray-400 uppercase tracking-wider bg-[#101116]">
            <th className="px-6 py-3.5">Recipient</th>
            <th className="px-6 py-3.5">Subject</th>
            <th className="px-6 py-3.5">Scheduled At</th>
            <th className="px-6 py-3.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1C1D26]">
          {loading ? (
            <TableSkeleton rows={3} />
          ) : emails.length === 0 ? (
            <tr><td colSpan={4}><EmptyState title="No matching emails" description={`No emails match "${query}"`} /></td></tr>
          ) : (
            emails.map((email) => (
              <tr key={email.id} className="hover:bg-[#161720] text-sm">
                <td className="px-6 py-4 font-medium text-white">{email.recipient}</td>
                <td className="px-6 py-4 text-gray-300">{email.subject}</td>
                <td className="px-6 py-4 text-gray-400 text-xs">{formatDate(email.scheduledAt)}</td>
                <td className="px-6 py-4"><StatusBadge status={email.status} /></td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);
