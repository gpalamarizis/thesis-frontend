// src/pages/Diorthoseis.jsx
// Βοηθός διορθώσεων — μόνο για διαχειριστές του γραφείου.
//
// Ο βοηθός ψάχνει και ΠΡΟΤΕΙΝΕΙ. Τίποτα δεν αλλάζει χωρίς «Εκτέλεση».
// Κάθε εκτέλεση αναιρείται από το Ιστορικό (η πιο πρόσφατη πρώτα).
// Για ό,τι δεν καλύπτεται, ο βοηθός συντάσσει αίτημα προς την ομάδα.

import { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import Tabs from '../components/Tabs';
import useConfirm from '../components/useConfirm';
import { diorthoseis } from '../api';
import { _t } from '../i18n';

const fmtDT = (d) => (d ? new Date(d).toLocaleString('el-GR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const KIND = () => ({ feature: _t("Νέα λειτουργία"), bug: _t("Σφάλμα"), data: _t("Διόρθωση δεδομένων") });
const AIT_STATUS = () => ({
  draft: [_t("Πρόχειρο"), '#744210', '#fefcbf'], sent: [_t("Στάλθηκε"), '#2b6cb0', '#bee3f8'],
  in_progress: [_t("Σε εξέλιξη"), '#553c9a', '#e9d8fd'], done: [_t("Ολοκληρώθηκε"), '#22543d', '#c6f6d5'],
  rejected: [_t("Απορρίφθηκε"), '#742a2a', '#fed7d7'],
});
const PROP_STATUS = () => ({
  pending: [_t("Για έλεγχο"), '#744210', '#fefcbf'], applied: [_t("Εκτελέστηκε"), '#22543d', '#c6f6d5'],
  rejected: [_t("Απορρίφθηκε"), '#4a5568', '#edf2f7'], undone: [_t("Αναιρέθηκε"), '#4a5568', '#edf2f7'],
});
function Badge({ map, value }) {
  const [label, color, bg] = map[value] || [value, '#4a5568', '#edf2f7'];
  return <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600, lineHeight: '18px', color, background: bg, whiteSpace: 'nowrap' }}>{label}</span>;
}

const BOX = { background: '#fff', border: '1px solid var(--gray-300)', borderRadius: 8 };
const EXAMPLES = () => [
  _t("Δύο υποθέσεις είναι η ίδια υπόθεση (διπλή καταχώριση)"),
  _t("Ο ίδιος πελάτης είναι καταχωρισμένος δύο φορές"),
  _t("Ανέβηκαν αρχεία σε λάθος υπόθεση"),
  _t("Θα ήθελα μια νέα λειτουργία"),
];

// ---------------------------------------------------------------------
// Κάρτα πρότασης
// ---------------------------------------------------------------------
function ProposalCard({ p, onChanged, ask, setErr }) {
  const [busy, setBusy] = useState(false);
  const pending = p.status === 'pending';
  const run = async () => {
    if (!await ask({
      title: p.plan.title,
      message: `${p.plan.lines.join('\n')}${p.plan.warnings?.length ? '\n\n⚠ ' + p.plan.warnings.join('\n⚠ ') : ''}\n\n${_t("Η αλλαγή μπορεί να αναιρεθεί από το Ιστορικό.")}`,
      confirmLabel: _t("Εκτέλεση"), danger: false,
    })) return;
    setBusy(true); setErr('');
    try { await diorthoseis.apply(p.aa); } catch (e) { setErr(e.message); }
    setBusy(false); onChanged();
  };
  const reject = async () => {
    setBusy(true); setErr('');
    try { await diorthoseis.reject(p.aa); } catch (e) { setErr(e.message); }
    setBusy(false); onChanged();
  };
  return (
    <div style={{ ...BOX, borderLeft: `4px solid ${pending ? 'var(--indigo-500)' : 'var(--gray-400)'}`, padding: '12px 16px', margin: '4px 0 12px', maxWidth: 760 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 24 }}>
        <strong style={{ fontSize: 15 }}>🛠️ {p.plan.title}</strong>
        <Badge map={PROP_STATUS()} value={p.status} />
      </div>
      {p.explanation && <div style={{ color: 'var(--gray-600)', fontSize: 13, marginTop: 6 }}>{p.explanation}</div>}
      <ul style={{ margin: '10px 0 0', paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
        {p.plan.lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
      {p.plan.warnings?.length > 0 && (
        <div style={{ background: '#fffaf0', border: '1px solid #fbd38d', borderRadius: 6, padding: '8px 12px', marginTop: 10, fontSize: 13 }}>
          {p.plan.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
        </div>
      )}
      {p.error && pending && <div className="error" style={{ marginTop: 10, marginBottom: 0 }}>{p.error}</div>}
      {pending && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn" onClick={run} disabled={busy}>{_t("Εκτέλεση")}</button>
          <button className="btn btn-secondary" onClick={reject} disabled={busy}>{_t("Απόρριψη")}</button>
        </div>
      )}
      {p.status === 'applied' && <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 10 }}>{_t("Αναίρεση από την καρτέλα «Ιστορικό».")}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------
// Κάρτα αιτήματος
// ---------------------------------------------------------------------
function AitimaCard({ a, onChanged, ask, setErr }) {
  const [title, setTitle] = useState(a.title);
  const [body, setBody] = useState(a.body);
  const [busy, setBusy] = useState(false);
  const draft = a.status === 'draft';
  const send = async () => {
    if (!await ask({ title: _t("Αποστολή αιτήματος"), message: _t("Το αίτημα θα σταλεί στην ομάδα του Thesis."), confirmLabel: _t("Αποστολή"), danger: false })) return;
    setBusy(true); setErr('');
    try { await diorthoseis.sendAitima(a.aa, { title, body }); } catch (e) { setErr(e.message); }
    setBusy(false); onChanged();
  };
  const remove = async () => {
    setBusy(true); setErr('');
    try { await diorthoseis.deleteAitima(a.aa); } catch (e) { setErr(e.message); }
    setBusy(false); onChanged();
  };
  return (
    <div style={{ ...BOX, borderLeft: `4px solid ${draft ? 'var(--brand-amber)' : 'var(--gray-400)'}`, padding: '12px 16px', margin: '4px 0 12px', maxWidth: 760 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 24 }}>
        <strong style={{ fontSize: 15 }}>📨 {_t("Αίτημα")} · {KIND()[a.kind] || a.kind}</strong>
        <Badge map={AIT_STATUS()} value={a.status} />
      </div>
      {draft ? (
        <>
          <div className="form-group" style={{ marginTop: 10 }}>
            <label>{_t("Τίτλος")}</label>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{_t("Περιγραφή")}</label>
            <textarea value={body} onChange={e => setBody(e.target.value)} rows={Math.min(14, Math.max(5, body.split('\n').length + 1))} style={{ width: '100%', fontFamily: 'inherit', fontSize: 14 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="btn" onClick={send} disabled={busy || !title.trim() || !body.trim()}>{_t("Αποστολή")}</button>
            <button className="btn btn-secondary" onClick={remove} disabled={busy}>{_t("Διαγραφή")}</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ fontWeight: 600, marginTop: 8 }}>{a.title}</div>
          <div style={{ whiteSpace: 'pre-wrap', fontSize: 14, marginTop: 4, color: 'var(--gray-700)' }}>{a.body}</div>
          <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 8 }}>{_t("Στάλθηκε")} {fmtDT(a.sent_at)}</div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Βοηθός (συνομιλία)
// ---------------------------------------------------------------------
function AssistantTab({ onActivity, sid, setSid }) {
  const [confirmNode, ask] = useConfirm();
  const [meta, setMeta] = useState(null);
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const endRef = useRef(null);

  const loadMeta = () => diorthoseis.sessions().then(setMeta).catch(e => setErr(e.message));
  const open = (id) => {
    setErr('');
    if (!id) { setSid(null); setItems([]); return; }
    diorthoseis.session(id).then(d => { setSid(d.id); setItems(d.items); }).catch(e => setErr(e.message));
  };
  useEffect(() => { loadMeta(); if (sid) open(sid); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [items, busy]);

  const send = async (t) => {
    const msg = (t ?? text).trim();
    if (!msg || busy) return;
    setBusy(true); setErr(''); setText('');
    setItems(x => [...x, { role: 'user', text: msg }]);
    try {
      const d = await diorthoseis.chat(sid, msg);
      setSid(d.id); setItems(d.items);
      loadMeta();
    } catch (e) { setErr(e.message); setText(msg); setItems(x => x.slice(0, -1)); }
    setBusy(false);
  };
  const refresh = () => { open(sid); onActivity(); };
  const remove = async (id) => {
    if (!await ask({ title: _t("Διαγραφή συνομιλίας"), message: _t("Διαγράφεται μόνο η συνομιλία· οι διορθώσεις και τα αιτήματα μένουν."), confirmLabel: _t("Διαγραφή") })) return;
    await diorthoseis.deleteSession(id).catch(e => setErr(e.message));
    if (id === sid) open(null);
    loadMeta();
  };

  const off = meta && !meta.model_ready;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
      {/* Συνομιλίες */}
      <div style={{ ...BOX, padding: 8 }}>
        <button className="btn" style={{ width: '100%' }} onClick={() => open(null)}>+ {_t("Νέα συνομιλία")}</button>
        <div style={{ marginTop: 8, maxHeight: 'calc(100vh - 330px)', overflowY: 'auto' }}>
          {(meta?.sessions || []).map(s => (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 4, borderRadius: 6, background: s.id === sid ? 'var(--indigo-50)' : 'transparent' }}>
              <button type="button" onClick={() => open(s.id)} title={s.title}
                style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 0, background: 'transparent', padding: '8px 8px', cursor: 'pointer', fontSize: 13, lineHeight: '18px' }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: s.id === sid ? 600 : 400 }}>{s.title || '—'}</div>
                <div style={{ color: 'var(--gray-600)', fontSize: 11 }}>{fmtDT(s.updated_at)}</div>
              </button>
              <button type="button" onClick={() => remove(s.id)} title={_t("Διαγραφή")}
                style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--gray-500)', width: 28, height: 28, flex: '0 0 28px' }}>✕</button>
            </div>
          ))}
        </div>
      </div>

      {/* Συνομιλία */}
      <div style={{ ...BOX, display: 'flex', flexDirection: 'column', height: 'calc(100vh - 250px)', minHeight: 420 }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          {!items.length && (
            <div style={{ color: 'var(--gray-700)', maxWidth: 640 }}>
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>{_t("Τι χρειάζεται διόρθωση;")}</div>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>
                {_t("Περιγράψτε το λάθος με δικά σας λόγια. Ο βοηθός βρίσκει τις εγγραφές και προτείνει τη διόρθωση με πλήρη προεπισκόπηση· τίποτα δεν αλλάζει αν δεν πατήσετε «Εκτέλεση», και κάθε διόρθωση αναιρείται. Για νέες λειτουργίες ή σφάλματα συντάσσει αίτημα προς την ομάδα του Thesis.")}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                {EXAMPLES().map(x => (
                  <button key={x} type="button" className="btn btn-secondary btn-sm" disabled={busy || off} onClick={() => setText(x)}>{x}</button>
                ))}
              </div>
            </div>
          )}
          {items.map((it, i) => {
            if (it.proposal) return <ProposalCard key={'p' + it.proposal.aa} p={it.proposal} onChanged={refresh} ask={ask} setErr={setErr} />;
            if (it.aitima) return <AitimaCard key={'a' + it.aitima.aa + it.aitima.status} a={it.aitima} onChanged={refresh} ask={ask} setErr={setErr} />;
            const me = it.role === 'user';
            return (
              <div key={i} style={{ display: 'flex', justifyContent: me ? 'flex-end' : 'flex-start', margin: '0 0 12px' }}>
                <div style={{ maxWidth: '75%', padding: '8px 12px', borderRadius: 10, whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.5,
                  background: me ? 'var(--indigo-500)' : 'var(--gray-200)', color: me ? '#fff' : 'var(--gray-800)' }}>{it.text}</div>
              </div>
            );
          })}
          {busy && <div style={{ color: 'var(--gray-600)', fontSize: 14 }}>{_t("Ο βοηθός ψάχνει…")}</div>}
          <div ref={endRef} />
        </div>
        {err && <div className="error" style={{ margin: '0 16px 8px' }}>{err}</div>}
        {off && <div className="error" style={{ margin: '0 16px 8px' }}>{_t("Ο βοηθός δεν είναι ενεργός αυτή τη στιγμή.")}</div>}
        <div style={{ borderTop: '1px solid var(--gray-300)', padding: 12, display: 'flex', gap: 8, alignItems: 'stretch' }}>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={2} disabled={busy || off}
            placeholder={_t("Γράψτε τι πήγε στραβά… (Enter: αποστολή, Shift+Enter: νέα γραμμή)")}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            style={{ flex: 1, resize: 'none', fontFamily: 'inherit', fontSize: 14, padding: '8px 10px', border: '1px solid var(--gray-300)', borderRadius: 6, margin: 0 }} />
          <button className="btn" onClick={() => send()} disabled={busy || off || !text.trim()} style={{ minWidth: 110 }}>{_t("Αποστολή")}</button>
        </div>
        {meta && <div style={{ fontSize: 11, color: 'var(--gray-600)', padding: '0 12px 8px', textAlign: 'right' }}>{_t("Σήμερα")}: {meta.used_today} / {meta.daily_limit}</div>}
      </div>
      {confirmNode}
    </div>
  );
}

// ---------------------------------------------------------------------
// Ιστορικό
// ---------------------------------------------------------------------
function HistoryTab({ stamp }) {
  const [confirmNode, ask] = useConfirm();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const load = () => diorthoseis.log().then(d => setRows(d.log)).catch(e => setErr(e.message));
  useEffect(() => { load(); }, [stamp]);
  const undo = async (r) => {
    if (!await ask({ title: _t("Αναίρεση διόρθωσης"), message: `${r.message}\n\n${_t("Τα δεδομένα επιστρέφουν όπως ήταν πριν την εκτέλεση.")}`, confirmLabel: _t("Αναίρεση") })) return;
    setErr('');
    try { await diorthoseis.undo(r.id); } catch (e) { setErr(e.message); }
    load();
  };
  if (!rows) return <div className="empty-state">{err || _t("Φόρτωση...")}</div>;
  return (
    <div>
      {err && <div className="error">{err}</div>}
      {!rows.length ? <div className="empty-state">{_t("Δεν έχουν γίνει διορθώσεις.")}</div> : (
        <table className="table">
          <thead><tr><th style={{ width: 150 }}>{_t("Ημερομηνία")}</th><th>{_t("Διόρθωση")}</th><th style={{ width: 200 }}>{_t("Χρήστης")}</th><th style={{ width: 120 }}>{_t("Κατάσταση")}</th><th style={{ width: 110 }}></th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td style={{ verticalAlign: 'top' }}>{fmtDT(r.created_at)}</td>
                <td style={{ verticalAlign: 'top' }}>
                  <button type="button" onClick={() => setOpenId(openId === r.id ? null : r.id)} style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left', color: 'var(--gray-800)', font: 'inherit' }}>
                    <strong>{r.plan?.title}</strong> — {r.message} <span style={{ color: 'var(--blue-500)' }}>{openId === r.id ? '▲' : '▼'}</span>
                  </button>
                  {openId === r.id && (
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, color: 'var(--gray-700)' }}>
                      {(r.plan?.lines || []).map((l, i) => <li key={i}>{l}</li>)}
                    </ul>
                  )}
                  {r.status === 'undone' && <div style={{ fontSize: 12, color: 'var(--gray-600)', marginTop: 4 }}>{_t("Αναιρέθηκε")} {fmtDT(r.undone_at)} · {r.undone_by}</div>}
                </td>
                <td style={{ verticalAlign: 'top' }}>{r.user_email}</td>
                <td style={{ verticalAlign: 'top' }}><Badge map={PROP_STATUS()} value={r.status} /></td>
                <td style={{ verticalAlign: 'top', textAlign: 'right' }}>{r.can_undo && <button className="btn btn-secondary btn-sm" onClick={() => undo(r)}>{_t("Αναίρεση")}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 8 }}>{_t("Αναιρείται πάντα η πιο πρόσφατη διόρθωση πρώτα.")}</div>
      {confirmNode}
    </div>
  );
}

// ---------------------------------------------------------------------
// Αιτήματα
// ---------------------------------------------------------------------
function RequestsTab({ stamp }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  useEffect(() => { diorthoseis.aitimata().then(d => setRows(d.aitimata)).catch(e => setErr(e.message)); }, [stamp]);
  if (!rows) return <div className="empty-state">{err || _t("Φόρτωση...")}</div>;
  if (!rows.length) return <div className="empty-state">{_t("Δεν υπάρχουν αιτήματα. Ζητήστε από τον βοηθό να συντάξει ένα.")}</div>;
  return (
    <table className="table">
      <thead><tr><th style={{ width: 150 }}>{_t("Ημερομηνία")}</th><th style={{ width: 160 }}>{_t("Είδος")}</th><th>{_t("Τίτλος")}</th><th style={{ width: 130 }}>{_t("Κατάσταση")}</th></tr></thead>
      <tbody>
        {rows.map(a => (
          <tr key={a.id}>
            <td style={{ verticalAlign: 'top' }}>{fmtDT(a.sent_at || a.created_at)}</td>
            <td style={{ verticalAlign: 'top' }}>{KIND()[a.kind] || a.kind}</td>
            <td style={{ verticalAlign: 'top' }}>
              <button type="button" onClick={() => setOpenId(openId === a.id ? null : a.id)} style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left', color: 'var(--gray-800)', font: 'inherit' }}>
                {a.title} <span style={{ color: 'var(--blue-500)' }}>{openId === a.id ? '▲' : '▼'}</span>
              </button>
              {openId === a.id && <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'var(--gray-700)', marginTop: 6 }}>{a.body}</div>}
              {a.platform_note && <div style={{ fontSize: 13, marginTop: 6 }}>💬 {a.platform_note}</div>}
            </td>
            <td style={{ verticalAlign: 'top' }}><Badge map={AIT_STATUS()} value={a.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Diorthoseis({ user, onLogout, onOpenCaseSearch }) {
  const [stamp, setStamp] = useState(0);
  const [sid, setSid] = useState(null);     // η ανοιχτή συνομιλία μένει όταν αλλάζει καρτέλα
  const isOwner = user.role === 'admin' || user.role === 'owner';
  return (
    <Layout user={user} onLogout={onLogout} onOpenCaseSearch={onOpenCaseSearch} title={_t("Βοηθός διορθώσεων")}>
      {!isOwner ? <div className="error">{_t("Μόνο για διαχειριστές του γραφείου.")}</div> : (
        <Tabs onChange={() => setStamp(s => s + 1)} tabs={[
          { label: '🤖 ' + _t("Βοηθός"), content: <AssistantTab sid={sid} setSid={setSid} onActivity={() => setStamp(s => s + 1)} /> },
          { label: '🕘 ' + _t("Ιστορικό"), content: <HistoryTab stamp={stamp} /> },
          { label: '📨 ' + _t("Αιτήματα"), content: <RequestsTab stamp={stamp} /> },
        ]} />
      )}
    </Layout>
  );
}

export default Diorthoseis;
