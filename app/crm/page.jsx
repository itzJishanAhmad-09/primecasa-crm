'use client';
import { useState } from 'react';
import { useCRM } from '@/lib/crm-api-store';
import Dashboard from '@/components/crm/Dashboard';
import LeadsView from '@/components/crm/LeadsView';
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

const ALL_TABS = ['Dashboard', 'Leads', 'Follow-ups', 'Visits', 'Bookings', 'Calls', 'Inbox', 'Reports', 'Settings'];

export default function CRMPage() {
  const crm = useCRM();
  const [tab, setTab] = useState('Dashboard');
  const [openId, setOpenId] = useState(null);

  if (!crm.ready) return <p style={{ padding: 24 }}>Loading...</p>;

  const lead = openId ? crm.leads.find(l => l.id === openId) : null;

  /* Follow-up count badge */
  const t = today();
  const overdueCount = crm.leads.filter(l => l.next && l.next <= t).length;

  return (
    <div className="crm">
      <div className="crm-row between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <nav className="crm-row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {ALL_TABS.map(t => (
            <button
              key={t}
              className={`crm-btn ${tab === t ? 'pri' : ''}`}
              onClick={() => setTab(t)}
            >
              {t}
              {t === 'Follow-ups' && overdueCount > 0 && (
                <span style={{
                  display: 'inline-block',
                  background: '#c8102e',
                  color: '#fff',
                  borderRadius: 99,
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '0 5px',
                  marginLeft: 5,
                  lineHeight: '16px',
                  verticalAlign: 'middle',
                }}>
                  {overdueCount}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="crm-row">
          {crm.me && <span className="crm-mute">{crm.me.name} ({crm.me.role})</span>}
          <button className="crm-btn" onClick={crm.logout}>Logout</button>
          <button className="crm-btn pri" onClick={() => setOpenId(0)}>+ Add lead</button>
        </div>
      </div>

      {tab === 'Dashboard' && <Dashboard stats={crm.stats} leads={crm.leads} me={crm.me} />}
      {tab === 'Leads' && <LeadsView leads={crm.leads} agents={crm.agents} onOpen={setOpenId} onLogCall={crm.logCall} />}
      {tab === 'Follow-ups' && <FollowUps leads={crm.leads} onOpen={setOpenId} onDone={crm.completeFollowUp} />}
      {tab === 'Visits' && <SiteVisits leads={crm.leads} onOpen={setOpenId} onMarkVisited={crm.markVisited} />}
      {tab === 'Bookings' && <Bookings leads={crm.leads} onOpen={setOpenId} />}
      {tab === 'Calls' && <Calls leads={crm.leads} onOpen={setOpenId} />}
      {tab === 'Inbox' && <Inbox leads={crm.leads} onSendMessage={crm.sendMessage} />}
      {tab === 'Reports' && <Reports leads={crm.leads} me={crm.me} />}
      {tab === 'Settings' && (
        <Settings
          properties={crm.properties}
          users={crm.users}
          onAddProperty={crm.addProperty}
          onRemoveProperty={crm.removeProperty}
          onAddAgent={crm.addAgent}
        />
      )}

      {openId !== null && (
        <LeadDialog
          key={openId}
          lead={lead}
          agents={crm.agents}
          properties={crm.properties}
          onSave={f => (lead ? crm.updateLead(lead.id, f) : crm.addLead(f))}
          onDelete={crm.deleteLead}
          onLogCall={crm.logCall}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}
