'use client';
import { useState } from 'react';
import { STAGES } from '@/lib/crm-store';

export default function PipelineBoard({ leads, onOpen, onMove }) {
  const [dragOver, setDragOver] = useState('');
  const [error, setError] = useState('');

  async function moveLead(id, stage) {
    const lead = leads.find((item) => item.id === id);
    if (!lead || lead.stage === stage) return;
    let lostReason = lead.lostReason;
    if (stage === 'Lost' && !lostReason) {
      lostReason = window.prompt('Enter the reason this lead was lost:')?.trim();
      if (!lostReason) return;
    }

    setError('');
    try {
      await onMove(id, { stage, ...(stage === 'Lost' ? { lostReason } : {}) });
    } catch (reason) {
      setError(reason?.message || 'Could not move the lead. Please retry.');
    }
  }

  return (
    <section className="crm-card" aria-label="Lead pipeline">
      <div className="crm-row between">
        <h2>Pipeline <em>{leads.length} leads</em></h2>
        <p className="crm-mute">Drag a card or use its stage menu to update it.</p>
      </div>
      {error && <p className="crm-od" role="alert">{error}</p>}
      <div className="crm-kanban-board">
        {STAGES.map((stage) => {
          const stageLeads = leads.filter((lead) => lead.stage === stage);
          return (
            <section
              className={`crm-kanban-column ${dragOver === stage ? 'drag-over' : ''}`}
              key={stage}
              onDragOver={(event) => { event.preventDefault(); setDragOver(stage); }}
              onDragLeave={() => setDragOver('')}
              onDrop={(event) => {
                event.preventDefault();
                setDragOver('');
                const id = Number(event.dataTransfer.getData('text/plain'));
                if (Number.isSafeInteger(id) && id > 0) moveLead(id, stage);
              }}
              aria-label={`${stage}, ${stageLeads.length} leads`}
            >
              <header className="crm-kanban-header">
                <b>{stage}</b>
                <span>{stageLeads.length}</span>
              </header>
              <div className="crm-kanban-cards">
                {stageLeads.map((lead) => (
                  <article
                    className="crm-kanban-lead"
                    key={lead.id}
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', String(lead.id));
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                  >
                    <button className="crm-kanban-lead-open" onClick={() => onOpen(lead.id)}>{lead.name}</button>
                    <span>{lead.phone}</span>
                    <span>{lead.project || 'No project'}{lead.budget ? ` · ${lead.budget}` : ''}</span>
                    <span className="crm-mute">{lead.owner || 'Unassigned'}</span>
                    {stage === 'Lost' && lead.lostReason && <span className="crm-od">{lead.lostReason}</span>}
                    <select
                      className="crm-kanban-stage-select"
                      value={stage}
                      aria-label={`Change ${lead.name} stage`}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => moveLead(lead.id, event.target.value)}
                    >
                      {STAGES.map((option) => <option key={option}>{option}</option>)}
                    </select>
                  </article>
                ))}
                {stageLeads.length === 0 && <p className="crm-mute">Drop leads here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
