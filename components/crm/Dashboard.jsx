'use client';
import { today, addDays, fmtDate } from '@/lib/crm-store';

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

function PipelineFunnel({ leads }) {
  const activeStages = ['Contacted', 'Interested', 'Site Visit', 'Negotiation', 'Won'];
  const interestedStages = ['Interested', 'Site Visit', 'Negotiation', 'Won'];
  const steps = [
    { label: 'ALL LEADS', value: leads.length, color: '#2da9ed' },
    { label: 'CONTACTED OR BEYOND', value: leads.filter(l => activeStages.includes(l.stage)).length, color: '#31b8c5' },
    { label: 'INTERESTED OR BEYOND', value: leads.filter(l => interestedStages.includes(l.stage)).length, color: '#f0ca42' },
    { label: 'WON', value: leads.filter(l => l.stage === 'Won').length, color: '#27bd8c' },
  ];
  const center = 145;
  const maxWidth = 210;
  const widths = steps.map(({ value }) => leads.length ? Math.max(8, maxWidth * value / leads.length) : 0);

  return (
    <div className="crm-pipeline-funnel">
      <div className="crm-pipeline-metrics">
        <div><span>TOTAL LEADS</span><b>{leads.length}</b></div>
        <div><span>TOTAL IN-PROGRESS</span><b>{leads.filter(l => activeStages.includes(l.stage) && l.stage !== 'Won').length}</b></div>
        <div><span>TOTAL CLOSED</span><b>{leads.filter(l => ['Won', 'Lost'].includes(l.stage)).length}</b></div>
      </div>
      <svg className="crm-funnel-svg" viewBox="0 0 510 154" role="img" aria-label="Lead conversion funnel">
        {leads.length === 0 ? (
          <text x="255" y="80" textAnchor="middle" className="crm-chart-empty">No leads yet</text>
        ) : steps.map((step, index) => {
          const y = index * 36;
          const topWidth = widths[index];
          const bottomWidth = widths[index + 1] ?? Math.max(8, topWidth * 0.35);
          const points = [
            `${center - topWidth / 2},${y}`,
            `${center + topWidth / 2},${y}`,
            `${center + bottomWidth / 2},${y + 34}`,
            `${center - bottomWidth / 2},${y + 34}`,
          ].join(' ');
          return (
            <g key={step.label}>
              <polygon points={points} fill={step.color} />
              <line x1={center + bottomWidth / 2} y1={y + 34} x2="285" y2={y + 34} stroke={step.color} strokeWidth="1.5" />
              <text x="294" y={y + 30} className="crm-funnel-label">
                {step.label} ({step.value}{leads.length ? ` · ${Math.round(step.value / leads.length * 100)}%` : ''})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function DonutChart({ title, segments }) {
  const total = segments.reduce((sum, [, value]) => sum + value, 0);
  const visibleSegments = segments.filter(([, value]) => value > 0);
  const radius = 43;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <section className="crm-donut-chart" aria-label={`${title} lead chart`}>
      <svg viewBox="0 0 120 120" role="img" aria-label={`${title}: ${total} leads`}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#edf0f3" strokeWidth="15" />
        {total > 0 && visibleSegments.map(([label, value, color]) => {
          const length = value / total * circumference;
          const circle = (
            <circle
              key={label}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="15"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 60 60)"
            />
          );
          offset += length;
          return circle;
        })}
        <text x="60" y="57" textAnchor="middle" className="crm-donut-total">{total}</text>
        <text x="60" y="73" textAnchor="middle" className="crm-donut-caption">LEADS</text>
      </svg>
      <h3>{title}</h3>
      <ul>
        {visibleSegments.map(([label, value, color]) => (
          <li key={label}><i style={{ background: color }} /><span>{label}</span><b>{value}</b></li>
        ))}
        {total === 0 && <li className="crm-chart-empty">No leads in this stage</li>}
      </ul>
    </section>
  );
}

export default function Dashboard({ stats: s, leads = [], me, onOpen, onDone }) {
  const t = today();
  const followUps = leads
    .filter(l => l.next && l.next <= addDays(7))
    .sort((a, b) => a.next.localeCompare(b.next) || (b.score || 0) - (a.score || 0));

  /* ---- Source breakdown ---- */
  const sourceMap = {};
  leads.forEach(l => { sourceMap[l.source] = (sourceMap[l.source] || 0) + 1; });
  const sources = Object.entries(sourceMap).sort((a, b) => b[1] - a[1]);
  const maxSrc = sources.length ? sources[0][1] : 1;

  const freshOutcomes = {};
  leads.filter(l => l.stage === 'New').forEach(l => {
    const outcome = l.calls?.length ? l.calls[l.calls.length - 1].outcome : 'Not contacted';
    freshOutcomes[outcome] = (freshOutcomes[outcome] || 0) + 1;
  });
  const chartColors = ['#fa4c55', '#2ab7c8', '#f7d15c', '#c4a92f', '#4b287d', '#102b48'];
  const freshSegments = Object.entries(freshOutcomes).map(([label, value], i) => [label, value, chartColors[i % chartColors.length]]);
  const progressSegments = [
    ['Contacted', 'Contacted'],
    ['Interested', 'Interested'],
    ['Site Visit', 'Site Visit'],
    ['Negotiation', 'Negotiation'],
  ].map(([label, stage], i) => [label, leads.filter(l => l.stage === stage).length, chartColors[(i + 1) % chartColors.length]]);
  const closedSegments = [
    ['Won', 'Won'],
    ['Lost', 'Lost'],
  ].map(([label, stage], i) => [label, leads.filter(l => l.stage === stage).length, chartColors[(i + 4) % chartColors.length]]);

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
    ['Won', s.won],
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

      <div className="crm-card">
        <div className="crm-row between">
          <h2>Follow-ups to action <em>{followUps.length}</em></h2>
        </div>
        {followUps.length === 0 && <p className="crm-mute">No overdue or upcoming follow-ups.</p>}
        {followUps.slice(0, 5).map(l => (
          <div className="crm-dashboard-followup" key={l.id}>
            <div className="crm-dashboard-followup-info">
              <b>{l.name}</b>
              <div className="crm-mute">{l.phone} · {l.project || 'No project'} · {l.owner || 'Unassigned'}</div>
            </div>
            <span className={l.next < t ? 'crm-od' : 'crm-mute'}>
              {l.next < t ? `Overdue · ${fmtDate(l.next)}` : l.next === t ? 'Today' : fmtDate(l.next)}
            </span>
            <a className="crm-btn sm" href={`tel:${l.phone}`} aria-label={`Call ${l.name}`}>Call</a>
            <button className="crm-btn sm" onClick={() => onOpen(l.id)}>Open</button>
            <button className="crm-btn sm" onClick={() => onDone(l.id)}>Done</button>
          </div>
        ))}
        {followUps.length > 5 && <p className="crm-mute">Showing 5 of {followUps.length} due or upcoming follow-ups.</p>}
      </div>

      <div className="crm-card crm-pipeline-panel">
        <h2>Lead Funnel by Stages</h2>
        <PipelineFunnel leads={leads} />
      </div>

      <div className="crm-card crm-tag-panel">
        <h2>Leads by Tags</h2>
        <div className="crm-donut-grid">
          <DonutChart title="Fresh Lead" segments={freshSegments} />
          <DonutChart title="In Progress" segments={progressSegments} />
          <DonutChart title="Closed" segments={closedSegments} />
        </div>
      </div>

      <div className="crm-card">
        <h2>Lead Sources</h2>
        {sources.length === 0 && <p className="crm-mute">No leads yet.</p>}
        {sources.map(([src, n]) => (
          <Bar key={src} label={src} value={n} max={maxSrc} color="#1f9d63" />
        ))}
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
