'use client';
import { useState } from 'react';
import { fmtDate, today } from '@/lib/crm-store';

let _id = 1;

export default function Estimates({ leads = [], onOpen }) {
  const [estimates, setEstimates] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ leadId: '', project: '', price: '', validUntil: '', notes: '' });

  const t = today();

  function save(e) {
    e.preventDefault();
    const lead = leads.find(l => String(l.id) === String(form.leadId));
    setEstimates(prev => [{
      id: _id++,
      leadId: form.leadId,
      leadName: lead?.name || '—',
      leadPhone: lead?.phone || '',
      project: form.project || lead?.project || '',
      price: form.price,
      validUntil: form.validUntil,
      notes: form.notes,
      status: 'Pending',
      created: t,
    }, ...prev]);
    setForm({ leadId: '', project: '', price: '', validUntil: '', notes: '' });
    setShowForm(false);
  }

  function changeStatus(id, status) {
    setEstimates(prev => prev.map(e => e.id === id ? { ...e, status } : e));
  }

  function del(id) {
    if (!confirm('Delete this estimate?')) return;
    setEstimates(prev => prev.filter(e => e.id !== id));
  }

  const total = estimates.length;
  const pending = estimates.filter(e => e.status === 'Pending').length;
  const approved = estimates.filter(e => e.status === 'Approved').length;
  const rejected = estimates.filter(e => e.status === 'Rejected').length;

  const statusTag = (s) => {
    if (s === 'Approved') return <span className="crm-tag g">{s}</span>;
    if (s === 'Rejected') return <span className="crm-tag n">{s}</span>;
    return <span className="crm-tag y">Pending</span>;
  };

  return (
    <div>
      {/* KPIs */}
      <div className="crm-kpis">
        <div className="crm-card kpi"><span>Total</span><b>{total}</b></div>
        <div className="crm-card kpi"><span>Pending</span><b>{pending}</b></div>
        <div className="crm-card kpi green"><span>Approved</span><b>{approved}</b></div>
        <div className="crm-card kpi"><span>Rejected</span><b>{rejected}</b></div>
      </div>

      {/* Header */}
      <div className="crm-card">
        <div className="crm-row between">
          <h2>Estimates / Quotes</h2>
          <button className="crm-btn pri" onClick={() => setShowForm(v => !v)}>
            {showForm ? '✕ Cancel' : '+ New Estimate'}
          </button>
        </div>

        {/* Inline form */}
        {showForm && (
          <form onSubmit={save} className="crm-form-panel" style={{ marginTop: 14 }}>
            <div className="crm-grid">
              <div className="crm-f">
                <label>Lead *</label>
                <select value={form.leadId} onChange={e => setForm({ ...form, leadId: e.target.value })} required>
                  <option value="">Select lead</option>
                  {leads.map(l => <option key={l.id} value={l.id}>{l.name} — {l.phone}</option>)}
                </select>
              </div>
              <div className="crm-f">
                <label>Project / Property</label>
                <input placeholder="e.g. 3 BHK in Wakad" value={form.project} onChange={e => setForm({ ...form, project: e.target.value })} />
              </div>
              <div className="crm-f">
                <label>Quoted Price (₹) *</label>
                <input placeholder="e.g. 85,00,000" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
              </div>
              <div className="crm-f">
                <label>Valid Until</label>
                <input type="date" value={form.validUntil} onChange={e => setForm({ ...form, validUntil: e.target.value })} />
              </div>
              <div className="crm-f wide">
                <label>Notes</label>
                <textarea placeholder="Include / exclude, payment terms…" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
            <div className="crm-row">
              <button className="crm-btn pri" type="submit">Save Estimate</button>
              <button className="crm-btn" type="button" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        )}

        {/* Table */}
        <div className="crm-tbl">
          <table>
            <thead>
              <tr>
                <th>Lead</th><th>Project</th><th>Quoted (₹)</th><th>Valid Until</th>
                <th>Status</th><th>Created</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {estimates.map(est => (
                <tr key={est.id} className="click" onClick={() => onOpen && leads.find(l => String(l.id) === String(est.leadId)) && onOpen(Number(est.leadId))}>
                  <td><b>{est.leadName}</b><div className="crm-mute">{est.leadPhone}</div></td>
                  <td>{est.project || '—'}</td>
                  <td><b>₹{est.price}</b></td>
                  <td>{est.validUntil ? fmtDate(est.validUntil) : '—'}{est.validUntil && est.validUntil < t && est.status === 'Pending' ? <span className="crm-od"> Expired</span> : null}</td>
                  <td>{statusTag(est.status)}</td>
                  <td className="crm-mute">{fmtDate(est.created)}</td>
                  <td onClick={e => e.stopPropagation()}>
                    <div className="crm-row">
                      {est.status === 'Pending' && <>
                        <button className="crm-btn sm grn" onClick={() => changeStatus(est.id, 'Approved')}>✓ Approve</button>
                        <button className="crm-btn sm dng" onClick={() => changeStatus(est.id, 'Rejected')}>✕ Reject</button>
                      </>}
                      <button className="crm-btn sm dng" onClick={() => del(est.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {estimates.length === 0 && <tr><td colSpan={7} className="crm-mute">No estimates yet. Click "New Estimate" to create one.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
