'use client';
import { useState } from 'react';
import { useCRM } from '@/lib/crm-api-store';
import Dashboard from '@/components/crm/Dashboard';
import LeadsView from '@/components/crm/LeadsView';
import PipelineBoard from '@/components/crm/PipelineBoard';
import FollowUps from '@/components/crm/FollowUps';
import LeadDialog from '@/components/crm/LeadDialog';
import Settings from '@/components/crm/Settings';
import SiteVisits from '@/components/crm/SiteVisits';
import Bookings from '@/components/crm/Bookings';
import Calls from '@/components/crm/Calls';
import Inbox from '@/components/crm/Inbox';
import Reports from '@/components/crm/Reports';
import { today } from '@/lib/crm-store';
import './crm.css';

const ADMIN_TABS = ['Dashboard', 'Leads', 'Pipeline', 'Follow-ups', 'Visits', 'Bookings', 'Calls', 'Inbox', 'Reports', 'Settings'];
const AGENT_TABS = ['Dashboard', 'Leads', 'Pipeline', 'Follow-ups', 'Visits', 'Bookings', 'Calls', 'Inbox'];
const MANAGER_TABS = [...AGENT_TABS, 'Settings'];
const TAB_LABELS = { Calls: 'Call logs' };

function TabIcon({ name }) {
  const icons = {
    Dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    Leads: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1zM16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 5v1" /></>,
    Pipeline: <><rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="10" rx="1" /><rect x="17" y="4" width="4" height="13" rx="1" /></>,
    'Follow-ups': <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    Visits: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z" /><circle cx="12" cy="10" r="2.5" /></>,
    Bookings: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    Calls: <path d="M6.5 3.5h3l1.5 4-2 1.5a15 15 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" />,
    Inbox: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6M3 15h5l2 2h4l2-2h5" /></>,
    Reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    Settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8z" /></>,
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

export default function CRMPage() {
  const crm = useCRM();
  const [tab, setTab] = useState('Dashboard');
  const [openId, setOpenId] = useState(null);

  if (!crm.ready) return <p style={{ padding: 24 }}>Loading...</p>;

  const isAdmin = crm.me?.role === 'ADMIN';
  const isManager = crm.me?.role === 'MANAGER';
  const tabs = isAdmin ? ADMIN_TABS : isManager ? MANAGER_TABS : AGENT_TABS;
  const activeTab = tabs.includes(tab) ? tab : 'Dashboard';
  const lead = openId ? crm.leads.find(l => l.id === openId) : null;

  /* Follow-up count badge */
  const t = today();
  const overdueCount = crm.leads.filter(l => l.next && l.next <= t).length;

  return (
    <div className="crm">
      <aside className="crm-sidebar">
        <nav className="crm-nav" aria-label="Main navigation">
          {tabs.map(t => (
            <button
              key={t}
              className={`crm-nav-btn ${activeTab === t ? 'active' : ''}`}
              onClick={() => setTab(t)}
              aria-current={activeTab === t ? 'page' : undefined}
            >
              <TabIcon name={t} />
              {TAB_LABELS[t] || t}
              {t === 'Follow-ups' && overdueCount > 0 && (
                <span className="crm-nav-badge">
                  {overdueCount}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="crm-sidebar-footer">
          <div className="crm-user-mark">{crm.me?.name?.slice(0, 1)?.toUpperCase() || 'U'}</div>
          <div className="crm-user-details">
            <b>{crm.me?.name}</b>
            <span>{isAdmin ? 'Administrator' : isManager ? 'Manager' : 'Agent'}</span>
          </div>
          <button className="crm-logout-btn" onClick={crm.logout} aria-label="Log out" title="Log out">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 17l5-5-5-5M15 12H3M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
          </button>
        </div>
      </aside>

      <main className="crm-main">
        <header className="crm-topbar">
          <div>
            <span className="crm-topbar-eyebrow">PRIMECASA CRM</span>
            <h1>{TAB_LABELS[activeTab] || activeTab}</h1>
          </div>
          <button className="crm-btn pri" onClick={() => setOpenId(0)}>+ Add lead</button>
        </header>

        <div className="crm-content">
          {activeTab === 'Dashboard' && (
            <Dashboard
              stats={crm.stats}
              leads={crm.leads}
              me={crm.me}
              onOpen={setOpenId}
              onDone={crm.completeFollowUp}
            />
          )}
          {activeTab === 'Leads' && <LeadsView leads={crm.leads} agents={crm.agents} onOpen={setOpenId} onLogCall={crm.logCall} onImport={crm.importLeads} />}
          {activeTab === 'Pipeline' && <PipelineBoard leads={crm.leads} onOpen={setOpenId} onMove={crm.updateLead} />}
          {activeTab === 'Follow-ups' && <FollowUps leads={crm.leads} onOpen={setOpenId} onDone={crm.completeFollowUp} />}
          {activeTab === 'Visits' && <SiteVisits leads={crm.leads} onOpen={setOpenId} onMarkVisited={crm.markVisited} />}
          {activeTab === 'Bookings' && <Bookings leads={crm.leads} onOpen={setOpenId} />}
          {activeTab === 'Calls' && <Calls leads={crm.leads} onOpen={setOpenId} />}
          {activeTab === 'Inbox' && <Inbox leads={crm.leads} onSendMessage={crm.sendMessage} />}
          {isAdmin && activeTab === 'Reports' && <Reports leads={crm.leads} me={crm.me} />}
          {(isAdmin || isManager) && activeTab === 'Settings' && (
            <Settings
              properties={crm.properties}
              users={crm.users}
              user={crm.me}
              onAddProperty={crm.addProperty}
              onRemoveProperty={crm.removeProperty}
              onAddAgent={crm.addAgent}
            />
          )}

          {openId !== null && (
            <LeadDialog
              key={openId}
              lead={lead}
              agents={crm.users.filter((user) => user.role === 'AGENT')}
              userRole={crm.me?.role}
              properties={crm.properties}
              onSave={f => (lead ? crm.updateLead(lead.id, f) : crm.addLead(f))}
              onDelete={crm.deleteLead}
              onLogCall={crm.logCall}
              onClose={() => setOpenId(null)}
            />
          )}
        </div>
      </main>
    </div>
  );
}
