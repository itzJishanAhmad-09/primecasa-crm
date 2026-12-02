'use client';
import { useEffect, useMemo, useState } from 'react';
import { STAGES, SOURCES, fmtDate, today } from '@/lib/crm-store';

const QUEUE_RESULTS = [
  ['Connected', 'Connected'],
  ['No answer', 'No answer'],
  ['Callback', 'Callback requested'],
  ['Not interested', 'Not interested'],
];

const dot = '\u00B7';

export const Due = ({ d }) =>
  !d ? null : d < today() ? (
    <span className="crm-od">Overdue {dot} {fmtDate(d)}</span>
  ) : d === today() ? (
    <b>Today</b>
  ) : (
    fmtDate(d)
  );

export const StageTag = ({ s }) => (
  <span className={`crm-tag ${s === 'Won' ? 'g' : s === 'New' || s === 'Lost' ? 'n' : ''}`}>{s}</span>
);

export default function LeadsView({ leads, agents, onOpen, onLogCall, onImport }) {
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [src, setSrc] = useState('');
  const [budget, setBudget] = useState('');
  const [ow, setOw] = useState('');
  const [queueIds, setQueueIds] = useState(null);
  const [queueIndex, setQueueIndex] = useState(0);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importing, setImporting] = useState(false);

  const budgets = useMemo(() => [...new Set(leads.map(l => l.budget).filter(Boolean))].sort(), [leads]);

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return leads
      .filter(l =>
        (!st || l.stage === st) &&
        (!src || l.source === src) &&
        (!budget || l.budget === budget) &&
        (!ow || (ow === 'Unassigned' ? !l.owner : l.owner === ow)) &&
        (!s || `${l.name}${l.phone}${l.project}${l.source}`.toLowerCase().includes(s))
      )
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  }, [leads, q, st, src, budget, ow]);

  const queueMode = queueIds !== null;
  const finished = queueMode && queueIndex >= queueIds.length;
  const currentLead = !queueMode || finished ? null : leads.find(l => l.id === queueIds[queueIndex]);

  useEffect(() => {
    if (!queueIds || queueIndex >= queueIds.length) return;
    if (!leads.some(l => l.id === queueIds[queueIndex])) setQueueIndex(i => i + 1);
  }, [leads, queueIds, queueIndex]);

  function startQueue() {
    setQueueIds(rows.map(l => l.id));
    setQueueIndex(0);
    setNote('');
  }

  function exitQueue() {
    setQueueIds(null);
    setQueueIndex(0);
    setNote('');
    setSaving(false);
  }

  async function record(outcome) {
    if (!currentLead || saving) return;
    setSaving(true);
    try {
      await onLogCall(currentLead.id, { outcome, note });
      setNote('');
      setQueueIndex(i => i + 1);
    } catch {
      /* api() already shows error */
    } finally {
      setSaving(false);
    }
  }

  function leadAge(created) {
    if (!created) return '';
    const days = Math.floor((new Date() - new Date(created + 'T00:00')) / 86400000);
    return days === 0 ? 'Today' : `${days}d`;
  }

  async function importFile(file) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setImportStatus('The file must be 2 MB or smaller.');
      return;
    }
    setImporting(true);
    setImportStatus('');
    try {
      const result = await onImport(file);
      setImportStatus(`Imported ${result.imported}; duplicates ${result.duplicates}; invalid ${result.invalid}.`);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="crm-card">
      {/* Queue: finished */}
      {queueMode && finished && (
        <div className="crm-queue">
          <div className="crm-row between">
            <h2>Calling session finished</h2>
            <button className="crm-btn" onClick={exitQueue}>Back to list</button>
          </div>
          <p className="crm-mute">{queueIds.length} leads were in this queue. Stages and follow-ups are saved.</p>
        </div>
      )}

      {/* Queue: active */}
      {queueMode && currentLead && (
        <div className="crm-queue">
          <div className="crm-row between">
            <h2>Calling: {currentLead.name} <span className="crm-mute">({queueIndex + 1} of {queueIds.length})</span></h2>
            <button className="crm-btn dng" onClick={exitQueue}>Exit queue</button>
          </div>
          <p style={{ fontSize: '1.1rem', margin: '10px 0' }}>
            <a href={`tel:${currentLead.phone}`}>{currentLead.phone}</a>
            {' '}{dot} {currentLead.stage} {dot} Score: {(currentLead.score || 0) >= 25 ? 'Hot ' : ''}{currentLead.score || 0}
            {currentLead.next ? <> {dot} Follow-up <Due d={currentLead.next} /></> : null}
          </p>
          <div className="crm-row">
            <input
              style={{ flex: 1, minWidth: 160 }}
              placeholder="Note (optional)"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
            <button className="crm-btn" onClick={() => onOpen(currentLead.id)}>Open lead</button>
            <button className="crm-btn" disabled={queueIndex === 0 || saving} onClick={() => setQueueIndex(i => i - 1)}>Previous</button>
            <button className="crm-btn" disabled={saving} onClick={() => setQueueIndex(i => i + 1)}>Skip</button>
          </div>
          <div className="crm-row" style={{ marginTop: 10 }}>
            {QUEUE_RESULTS.map(([label, outcome]) => (
              <button
                key={outcome}
                className={`crm-btn ${outcome === 'Not interested' ? 'dng' : 'pri'}`}
                disabled={saving}
                onClick={() => record(outcome)}
              >
                {saving ? 'Saving...' : label}
              </button>
            ))}
          </div>
          <p className="crm-mute" style={{ marginTop: 8 }}>
            Connected → New lead Contacted. No answer / Callback → kal ki follow-up. Not interested → Lost.
          </p>
        </div>
      )}

      {/* Filters row */}
      <div className="crm-row between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="crm-row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <input type="search" placeholder="Search name, phone, project" value={q} onChange={e => setQ(e.target.value)} />
          <select value={st} onChange={e => setSt(e.target.value)}>
            <option value="">All stages</option>
            {STAGES.map(s => <option key={s}>{s}</option>)}
          </select>
          <select value={src} onChange={e => setSrc(e.target.value)}>
            <option value="">All sources</option>
            {SOURCES.map(s => <option key={s}>{s}</option>)}
          </select>
          <select value={budget} onChange={e => setBudget(e.target.value)}>
            <option value="">All budgets</option>
            {budgets.map(b => <option key={b}>{b}</option>)}
          </select>
          <select value={ow} onChange={e => setOw(e.target.value)}>
            <option value="">All owners</option>
            {[...agents, 'Unassigned'].map(a => <option key={a}>{a}</option>)}
          </select>
          <span className="crm-mute" style={{ alignSelf: 'center', fontSize: 12 }}>{rows.length} leads</span>
        </div>
        {!queueMode && (
          <div className="crm-row">
            <label className="crm-btn">
              {importing ? 'Importing...' : 'Import CSV/XLSX'}
              <input
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                disabled={importing}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  importFile(file).catch(() => setImportStatus('Import failed. Check the file and try again.'));
                }}
                hidden
              />
            </label>
            <button className="crm-btn pri" onClick={startQueue} disabled={rows.length === 0}>
              Start calling queue ({rows.length})
            </button>
          </div>
        )}
      </div>
      {importStatus && <p className="crm-mute" role="status">{importStatus}</p>}

      {/* Table */}
      <div className="crm-tbl">
        <table>
          <thead>
            <tr>
              <th>Score</th>
              <th>Lead</th>
              <th>Interested in</th>
              <th>Source</th>
              <th>Stage</th>
              <th>Next follow-up</th>
              <th>Owner</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(l => (
              <tr key={l.id} className="click" onClick={() => onOpen(l.id)}>
                <td>
                  <b style={{ color: (l.score || 0) >= 25 ? '#b31b1b' : '#333' }}>
                    {(l.score || 0) >= 25 ? '🔥 ' : ''}{l.score || 0}
                  </b>
                </td>
                <td>
                  <b>{l.name}</b>
                  <div className="crm-mute">{l.phone} · <span title="Lead age">{leadAge(l.created)}</span></div>
                </td>
                <td>{l.project}<div className="crm-mute">{l.budget}</div></td>
                <td>{l.source}</td>
                <td><StageTag s={l.stage} /></td>
                <td><Due d={l.next} /></td>
                <td>{l.owner || <span className="crm-mute">Unassigned</span>}</td>
                <td onClick={e => e.stopPropagation()}>
                  <a
                    href={`https://wa.me/${(l.phone || '').replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="crm-btn sm"
                    title="WhatsApp"
                    style={{ textDecoration: 'none' }}
                  >
                    💬
                  </a>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={8} className="crm-mute">No leads match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
