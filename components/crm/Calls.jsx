'use client';
import { useMemo, useState } from 'react';
import { OUTCOMES, fmtDate, today, iso } from '@/lib/crm-store';

function getWeekStart() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return iso(d);
}

export default function Calls({ leads, onOpen }) {
  const [outcome, setOutcome] = useState('');
  const [agent, setAgent] = useState('');
  const [dateRange, setDateRange] = useState('all');

  const t = today();
  const weekStart = getWeekStart();

  const allCalls = useMemo(() => {
    const calls = [];
    leads.forEach(l => {
      (l.calls || []).forEach(c => {
        calls.push({ ...c, leadId: l.id, leadName: l.name, phone: l.phone });
      });
    });
    return calls.sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  }, [leads]);

  const agents = [...new Set(allCalls.map(c => c.by).filter(Boolean))];

  const filtered = allCalls.filter(c => {
    if (outcome && c.outcome !== outcome) return false;
    if (agent && c.by !== agent) return false;
    if (dateRange === 'today' && c.date !== t) return false;
    if (dateRange === 'week' && c.date < weekStart) return false;
    return true;
  });

  const rangeLabel = { all: 'All time', today: 'Today', week: 'This Week' };

  /* Stats summary */
  const connected = filtered.filter(c => c.outcome === 'Connected').length;
  const notInterested = filtered.filter(c => c.outcome === 'Not interested').length;

  return (
    <div className="crm-card">
      <div className="crm-row between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0 }}>
            Calls <em>{filtered.length}</em>
            {filtered.length > 0 && (
              <span className="crm-mute" style={{ fontSize: 13, fontWeight: 400, marginLeft: 10 }}>
                {connected} connected · {notInterested} not interested
              </span>
            )}
          </h2>
        </div>
        <div className="crm-row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {/* Date range */}
          {['all', 'today', 'week'].map(r => (
            <button
              key={r}
              className={`crm-btn sm ${dateRange === r ? 'pri' : ''}`}
              onClick={() => setDateRange(r)}
            >
              {rangeLabel[r]}
            </button>
          ))}
          <select value={outcome} onChange={e => setOutcome(e.target.value)}>
            <option value="">All outcomes</option>
            {OUTCOMES.map(o => <option key={o}>{o}</option>)}
          </select>
          <select value={agent} onChange={e => setAgent(e.target.value)}>
            <option value="">All agents</option>
            {agents.map(a => <option key={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className="crm-tbl">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Lead</th>
              <th>Outcome</th>
              <th>Agent</th>
              <th>Duration</th>
              <th>Note</th>
              <th>Recording</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c, i) => (
              <tr key={i} className="click" onClick={() => onOpen(c.leadId)}>
                <td>{fmtDate(c.date)}<div className="crm-mute">{c.time}</div></td>
                <td><b>{c.leadName}</b><div className="crm-mute">{c.phone}</div></td>
                <td>
                  <span className={`crm-tag ${c.outcome === 'Connected' ? 'g' : c.outcome === 'Not interested' ? 'n' : ''}`}>
                    {c.outcome}
                  </span>
                </td>
                <td>{c.by || '—'}</td>
                <td className="crm-mute">
                  {c.duration ? `${c.duration}s` : '—'}
                </td>
                <td className="crm-mute">{c.note || '—'}</td>
                <td onClick={e => e.stopPropagation()}>
                  {c.recordingUrl
                    ? <a href={c.recordingUrl} target="_blank" rel="noreferrer" className="crm-btn sm">▶ Play</a>
                    : <span className="crm-mute">—</span>
                  }
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="crm-mute">No calls found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
