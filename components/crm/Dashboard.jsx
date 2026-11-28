'use client';
import { today, iso, SOURCES } from '@/lib/crm-store';

function Bar({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="crm-fun">
      <span style={{ fontSize: 12, color: '#6b6e76' }}>{label}</span>
      <u style={{ width: `${pct}%`, display: 'block', height: 18, borderRadius: 5, background: color || '#c8102e', minWidth: value > 0 ? 4 : 0 }} />
      <b>{value}</b>
    </div>
  );
}

export default function Dashboard({ stats: s, leads = [], me }) {
  const t = today();

  /* ---- Source breakdown ---- */
  const sourceMap = {};
  leads.forEach(l => { sourceMap[l.source] = (sourceMap[l.source] || 0) + 1; });
  const sources = Object.entries(sourceMap).sort((a, b) => b[1] - a[1]);
  const maxSrc = sources.length ? sources[0][1] : 1;

  /* ---- Conversion funnel ---- */
  const funnelStages = ['New', 'Contacted', 'Interested', 'Site visit', 'Negotiation', 'Booked'];
  const funnelData = funnelStages.map(st => [st, leads.filter(l => l.stage === st).length]);
  const funnelMax = s.total || 1;

  /* ---- Agent leaderboard ---- */
  const agentMap = {};
  leads.forEach(l => {
    const name = l.owner || 'Unassigned';
    if (!agentMap[name]) agentMap[name] = { leads: 0, callsToday: 0, followupsPending: 0 };
    agentMap[name].leads++;
    (l.calls || []).forEach(c => { if (c.date === t) agentMap[name].callsToday++; });
    if (l.next && l.next <= t) agentMap[name].followupsPending++;
  });
  const agentRows = Object.entries(agentMap).sort((a, b) => b[1].callsToday - a[1].callsToday);

  const kpi = [
    ['New today', s.newToday],
    ['Calls today', s.callsToday],
    ['Visits (7d)', s.visitsWeek],
    ['Bookings', s.booked],
    ['Hot leads', s.hot, true],
  ];

  return (
    <>
      {/* KPI Cards */}
      <div className="crm-kpis">
        {kpi.map(([l, v, hot]) => (
          <div key={l} className={`crm-card kpi ${hot ? 'hot' : ''}`}>
            <span>{l}</span><b>{v}</b>
          </div>
        ))}
      </div>

      {/* Pipeline */}
      <div className="crm-card">
        <h2>Pipeline <em>{s.total} leads</em></h2>
        {s.pipeline.map(([stage, n]) => (
          <Bar key={stage} label={stage} value={n} max={s.total} />
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {/* Source Breakdown */}
        <div className="crm-card">
          <h2>Lead Sources</h2>
          {sources.length === 0 && <p className="crm-mute">No leads yet.</p>}
          {sources.map(([src, n]) => (
            <Bar key={src} label={src} value={n} max={maxSrc} color="#1f9d63" />
          ))}
        </div>

        {/* Conversion Funnel */}
        <div className="crm-card">
          <h2>Conversion Funnel</h2>
          {funnelData.map(([stage, n]) => (
            <Bar key={stage} label={stage} value={n} max={funnelMax} color="#c8102e" />
          ))}
        </div>
      </div>

      {/* Agent Leaderboard — Admin only */}
      {me?.role === 'ADMIN' && (
        <div className="crm-card">
          <h2>Today's Activity <em style={{ fontSize: 13, fontWeight: 400 }}>agent-wise</em></h2>
          <div className="crm-tbl">
            <table>
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Leads</th>
                  <th>Calls today</th>
                  <th>Follow-ups due</th>
                </tr>
              </thead>
              <tbody>
                {agentRows.map(([name, d]) => (
                  <tr key={name}>
                    <td><b>{name}</b></td>
                    <td>{d.leads}</td>
                    <td>
                      <b style={{ color: d.callsToday > 0 ? '#1f9d63' : '#6b6e76' }}>{d.callsToday}</b>
                    </td>
                    <td>
                      <span style={{ color: d.followupsPending > 0 ? '#c8102e' : '#6b6e76', fontWeight: 700 }}>
                        {d.followupsPending}
                      </span>
                    </td>
                  </tr>
                ))}
                {agentRows.length === 0 && (
                  <tr><td colSpan={4} className="crm-mute">No data yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
