'use client';
import { useState } from 'react';
import { today, iso } from '@/lib/crm-store';

function getWeekStart() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return iso(d);
}

function getMonthPrefix() {
  return today().slice(0, 7); // "YYYY-MM"
}

export default function Reports({ leads = [], me }) {
  const [range, setRange] = useState('week');

  if (me?.role !== 'ADMIN') {
    return (
      <div className="crm-card">
        <p className="crm-mute" style={{ padding: 24 }}>Reports sirf Admin dekh sakta hai.</p>
      </div>
    );
  }

  const t = today();
  const weekStart = getWeekStart();
  const monthPrefix = getMonthPrefix();

  function inRange(dateStr) {
    if (!dateStr) return false;
    if (range === 'today') return dateStr === t;
    if (range === 'week') return dateStr >= weekStart;
    if (range === 'month') return dateStr.startsWith(monthPrefix);
    return true;
  }

  /* ---- Agent Performance ---- */
  const agentMap = {};
  leads.forEach(l => {
    const name = l.owner || 'Unassigned';
    if (!agentMap[name]) {
      agentMap[name] = {
        name,
        leadsAssigned: 0,
        callsInPeriod: 0,
        connected: 0,
        notInterested: 0,
        followupsPending: 0,
        lastActive: '',
      };
    }
    agentMap[name].leadsAssigned++;
    if (l.next && l.next <= t) agentMap[name].followupsPending++;
    (l.calls || []).forEach(c => {
      if (inRange(c.date)) {
        agentMap[name].callsInPeriod++;
        if (c.outcome === 'Connected') agentMap[name].connected++;
        if (c.outcome === 'Not interested') agentMap[name].notInterested++;
      }
      if (c.date > agentMap[name].lastActive) agentMap[name].lastActive = c.date;
    });
  });
  const agentRows = Object.values(agentMap).sort((a, b) => b.callsInPeriod - a.callsInPeriod);

  /* ---- Source Report ---- */
  const srcMap = {};
  leads.forEach(l => {
    const src = l.source || 'Unknown';
    if (!srcMap[src]) srcMap[src] = { total: 0, calls: 0, converted: 0 };
    srcMap[src].total++;
    if (!['New', 'Lost'].includes(l.stage)) srcMap[src].converted++;
    (l.calls || []).forEach(c => { if (inRange(c.date)) srcMap[src].calls++; });
  });
  const srcRows = Object.entries(srcMap).sort((a, b) => b[1].total - a[1].total);

  /* ---- Export CSV ---- */
  function exportCsv() {
    const headers = ['Agent', 'Leads', 'Calls', 'Connected', 'Not Interested', 'Follow-ups Due', 'Last Active'];
    const rows = agentRows.map(a => [
      a.name, a.leadsAssigned, a.callsInPeriod, a.connected, a.notInterested, a.followupsPending, a.lastActive || '-'
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${t}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const rangeLabel = { today: 'Today', week: 'This Week', month: 'This Month' };

  return (
    <div>
      {/* Date range selector */}
      <div className="crm-card">
        <div className="crm-row between">
          <h2>Reports — {rangeLabel[range]}</h2>
          <div className="crm-row">
            {['today', 'week', 'month'].map(r => (
              <button
                key={r}
                className={`crm-btn ${range === r ? 'pri' : ''}`}
                onClick={() => setRange(r)}
              >
                {rangeLabel[r]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Agent Performance */}
      <div className="crm-card">
        <div className="crm-row between">
          <h2>Agent Performance</h2>
          <button className="crm-btn" onClick={exportCsv}>Export CSV</button>
        </div>
        <div className="crm-tbl">
          <table>
            <thead>
              <tr>
                <th>Agent</th>
                <th>Leads</th>
                <th>Calls ({rangeLabel[range]})</th>
                <th>Connected</th>
                <th>Not Interested</th>
                <th>Follow-ups Due</th>
                <th>Last Active</th>
              </tr>
            </thead>
            <tbody>
              {agentRows.map(a => (
                <tr key={a.name}>
                  <td><b>{a.name}</b></td>
                  <td>{a.leadsAssigned}</td>
                  <td><b style={{ color: a.callsInPeriod > 0 ? '#1f9d63' : '#6b6e76' }}>{a.callsInPeriod}</b></td>
                  <td><span className="crm-tag g">{a.connected}</span></td>
                  <td><span className={`crm-tag ${a.notInterested > 0 ? 'n' : ''}`}>{a.notInterested}</span></td>
                  <td>
                    <span style={{ color: a.followupsPending > 0 ? '#c8102e' : '#6b6e76', fontWeight: 700 }}>
                      {a.followupsPending}
                    </span>
                  </td>
                  <td className="crm-mute">{a.lastActive || '—'}</td>
                </tr>
              ))}
              {agentRows.length === 0 && (
                <tr><td colSpan={7} className="crm-mute">No data yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Source Report */}
      <div className="crm-card">
        <h2>Source Performance</h2>
        <div className="crm-tbl">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Total Leads</th>
                <th>Calls ({rangeLabel[range]})</th>
                <th>In Progress / Beyond</th>
                <th>Conversion %</th>
              </tr>
            </thead>
            <tbody>
              {srcRows.map(([src, d]) => {
                const pct = d.total > 0 ? Math.round((d.converted / d.total) * 100) : 0;
                return (
                  <tr key={src}>
                    <td><b>{src}</b></td>
                    <td>{d.total}</td>
                    <td>{d.calls}</td>
                    <td>{d.converted}</td>
                    <td>
                      <span style={{
                        color: pct >= 50 ? '#1f9d63' : pct >= 20 ? '#c8102e' : '#6b6e76',
                        fontWeight: 700
                      }}>
                        {pct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
              {srcRows.length === 0 && (
                <tr><td colSpan={5} className="crm-mute">No data yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
