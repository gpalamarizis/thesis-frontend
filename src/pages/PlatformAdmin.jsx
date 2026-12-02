// src/pages/PlatformAdmin.jsx
// Super-admin panel: διαχείριση όλης της πλατφόρμας.
// Ορατή μόνο σε users με is_platform_admin = true.

import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import Tabs from '../components/Tabs';
import useConfirm from '../components/useConfirm';
import usePrompt from '../components/usePrompt';
import Modal from '../components/Modal';
import { platform } from '../api';

import { toISODate } from '../utils/format';
import DateInput from '../components/DateInput';
import { TERM, DEFAULT_VAT } from '../utils/region';
import { _t, _tc } from '../i18n';
function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('el-GR');
}
function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('el-GR');
}
function fmtCurrency(n) {
  if (n == null) return '—';
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(n);
}
function fmtBytes(b) {
  if (b == null || b === 0) return '0 B';
  const mb = b / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
function statusBadge(status) {
  const map = {
    active:    { color: '#38a169', bg: '#c6f6d5', label: _t("Ενεργή") },
    trial:     { color: '#3182ce', bg: '#bee3f8', label: _t("Δοκιμαστική") },
    expired:   { color: '#e53e3e', bg: '#fed7d7', label: _t("Ληγμένη") },
    cancelled: { color: '#718096', bg: '#e2e8f0', label: _t("Ακυρωμένη") },
  };
  const s = map[status] || { color: '#718096', bg: '#e2e8f0', label: status };
  return <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600, color: s.color, background: s.bg }}>{s.label}</span>;
}

// ==================== DASHBOARD TAB ====================
function DashboardTab() {
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    platform.stats().then(d => setStats(d.data || d)).catch(e => setErr(e.message));
  }, []);
  if (err) return <div className="error">{err}</div>;
  if (!stats) return <div className="empty-state">{_t("Φόρτωση...")}</div>;

  const cards = [
    { label: _t("Σύνολο οργανισμών"), value: stats.organizations?.total, color: '#3182ce' },
    { label: _t("Ενεργές συνδρομές"),  value: stats.organizations?.active, color: '#38a169' },
    { label: 'Trial',              value: stats.organizations?.trial, color: '#d69e2e' },
    { label: _t("Ληγμένες"),           value: stats.organizations?.expired, color: '#e53e3e' },
    { label: _t("Νέες (30 ημερών)"),   value: stats.organizations?.new_last_30d, color: '#805ad5' },
    { label: _t("Ενεργοί χρήστες"),    value: stats.users, color: '#3182ce' },
    { label: _t("MRR (μηνιαία)"),      value: fmtCurrency(stats.mrr), color: '#38a169' },
    { label: _t("Έσοδα 30 ημερών"),    value: fmtCurrency(stats.subscriptions?.revenue_last_30d), color: '#38a169' },
    { label: _t("Έσοδα σύνολο"),       value: fmtCurrency(stats.subscriptions?.revenue_total), color: '#2d3748' },
    { label: _t("Ενεργοί partners"),   value: stats.partners_active, color: '#805ad5' },
    { label: _t("Commissions που οφείλονται"), value: fmtCurrency(stats.subscriptions?.commissions_owed), color: '#e53e3e' },
    { label: 'Suspended',          value: stats.organizations?.suspended, color: '#e53e3e' },
  ];

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12, marginBottom: 20 }}>
        {cards.map((c, i) => (
          <div key={i} style={{ padding: 16, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#718096', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: c.color }}>{c.value ?? 0}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== ORGANIZATIONS TAB ====================
function OrganizationsTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filters, setFilters] = useState({ q: '', status: '', plan_type: '' });
  const [selectedOrg, setSelectedOrg] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const load = () => {
    setLoading(true);
    const p = {};
    if (filters.q) p.q = filters.q;
    if (filters.status) p.status = filters.status;
    if (filters.plan_type) p.plan_type = filters.plan_type;
    platform.orgs(p).then(d => setRows(d.data || [])).catch(e => setErr(e.message)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filters]);

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-success" onClick={() => setCreateOpen(true)}>{_t("+ Νέα Εταιρεία")}</button>
      </div>

      <div className="filter-bar" style={{ marginBottom: 16 }}>
        <input type="text" placeholder={_t("Αναζήτηση (όνομα, slug, email)")} value={filters.q} onChange={e => setFilters(f => ({ ...f, q: e.target.value }))} style={{ minWidth: 300 }} />
        <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">{_t("— κατάσταση —")}</option>
          <option value="active">{_t("Ενεργή")}</option>
          <option value="trial">Trial</option>
          <option value="expired">{_t("Ληγμένη")}</option>
          <option value="cancelled">{_t("Ακυρωμένη")}</option>
        </select>
        <select value={filters.plan_type} onChange={e => setFilters(f => ({ ...f, plan_type: e.target.value }))}>
          <option value="">{_t("— τύπος —")}</option>
          <option value="solo">Solo</option>
          <option value="partnership_shared">Partnership Shared</option>
          <option value="partnership_private">Partnership Private</option>
          <option value="law_firm">Law Firm</option>
        </select>
      </div>

      {err && <div className="error">{err}</div>}
      {loading ? <div className="empty-state">{_t("Φόρτωση...")}</div> : (
        <table className="table">
          <thead><tr>
            <th>{_t("Όνομα")}</th>
            <th>{_t("Τύπος")}</th>
            <th>{_t("Κατάσταση")}</th>
            <th>{_t("Χρήστες")}</th>
            <th>{_t("Υποθέσεις")}</th>
            <th>Storage</th>
            <th>{_t("Trial λήγει")}</th>
            <th>{_t("Συνδρομή λήγει")}</th>
            <th>Partner</th>
            <th>{_t("Έσοδα")}</th>
            <th></th>
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className={r.suspended ? 'row-danger' : ''}>
                <td><strong>{r.name}</strong>{r.suspended && <div style={{ fontSize: 12, color: '#e53e3e' }}>⛔ Suspended</div>}</td>
                <td style={{ fontSize: 12 }}>{r.plan_type || '—'}</td>
                <td>{statusBadge(r.subscription_status)}</td>
                <td>{r.active_users}/{r.max_users || '?'}</td>
                <td>{r.total_cases}</td>
                <td>{fmtBytes(r.storage_bytes_used)} / {r.storage_quota_mb ? `${(r.storage_quota_mb/1024).toFixed(0)} GB` : '?'}</td>
                <td style={{ fontSize: 12 }}>{fmtDate(r.trial_ends_at)}</td>
                <td style={{ fontSize: 12 }}>{fmtDate(r.subscription_ends_at)}</td>
                <td style={{ fontSize: 12 }}>{r.partner_name || '—'}</td>
                <td style={{ textAlign: 'right' }}>{fmtCurrency(r.revenue_ytd)}</td>
                <td><button className="btn btn-sm btn-secondary" onClick={() => setSelectedOrg(r.id)}>{_t("Λεπτ.")}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {selectedOrg && <OrgDetailModal orgId={selectedOrg} onClose={() => setSelectedOrg(null)} onReload={load} />}
      {createOpen && <CreateOrgModal onClose={() => setCreateOpen(false)} onCreated={load} />}
    </div>
  );
}

// ==================== CREATE ORG MODAL ====================
function CreateOrgModal({ onClose, onCreated }) {
  const today = toISODate(new Date());
  const [form, setForm] = useState({
    name: '', slug: '', plan_type: 'enterprise',
    admin_email: '', admin_password: '',
    admin_first_name: '', admin_last_name: '',
    subscription_start: today, subscription_years: 1,
    billing_email: '', billing_afm: '', billing_phone: '',
    max_users: 20, notes: ''
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await platform.createOrg(form);
      onCreated(); onClose();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title={_t("Νέα Εταιρεία")} onClose={onClose} size="xl" actions={<>
      <button className="btn btn-secondary" onClick={onClose}>{_t("Άκυρο")}</button>
      <button className="btn btn-success" onClick={submit} disabled={busy}>
        {busy ? _t("Δημιουργία...") : _t("Δημιουργία")}
      </button>
    </>}>
      {err && <div className="error">{err}</div>}
      <h3>{_t("Στοιχεία εταιρείας")}</h3>
      <div className="form-grid-2">
        <div className="form-group"><label>{_t("Επωνυμία*")}</label><input value={form.name} onChange={e => upd('name', e.target.value)} /></div>
        <div className="form-group"><label>Slug*</label><input value={form.slug} onChange={e => upd('slug', e.target.value)} placeholder="onoma-etaireias" /></div>
        <div className="form-group"><label>{_t("Πλάνο")}</label>
          <select value={form.plan_type} onChange={e => upd('plan_type', e.target.value)}>
            <option value="solo">Solo</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
        </div>
        <div className="form-group"><label>{_t("Έναρξη συνδρομής")}</label><DateInput value={form.subscription_start} onChange={e => upd('subscription_start', e.target.value)} /></div>
        <div className="form-group"><label>{_t("Διάρκεια (έτη)")}</label><input type="number" min="1" max="10" value={form.subscription_years} onChange={e => upd('subscription_years', parseInt(e.target.value))} /></div>
        <div className="form-group"><label>{_t("Max χρήστες")}</label><input type="number" value={form.max_users} onChange={e => upd('max_users', parseInt(e.target.value))} /></div>
        <div className="form-group"><label>{_t("Email τιμολόγησης")}</label><input type="email" value={form.billing_email} onChange={e => upd('billing_email', e.target.value)} /></div>
        <div className="form-group"><label>{TERM.afm}</label><input value={form.billing_afm} onChange={e => upd('billing_afm', e.target.value)} /></div>
        <div className="form-group"><label>{_t("Τηλέφωνο")}</label><input value={form.billing_phone} onChange={e => upd('billing_phone', e.target.value)} /></div>
      </div>
      <div className="form-group"><label>{_t("Σημειώσεις")}</label><textarea rows="2" value={form.notes} onChange={e => upd('notes', e.target.value)} /></div>

      <h3 style={{ marginTop: 20 }}>{_t("Πρώτος χρήστης (Admin)")}</h3>
      <div className="form-grid-2">
        <div className="form-group"><label>{_t("Όνομα")}</label><input value={form.admin_first_name} onChange={e => upd('admin_first_name', e.target.value)} /></div>
        <div className="form-group"><label>{_t("Επώνυμο")}</label><input value={form.admin_last_name} onChange={e => upd('admin_last_name', e.target.value)} /></div>
        <div className="form-group"><label>Email admin*</label><input type="email" value={form.admin_email} onChange={e => upd('admin_email', e.target.value)} /></div>
        <div className="form-group"><label>Password admin* (min 8)</label><input type="text" value={form.admin_password} onChange={e => upd('admin_password', e.target.value)} /></div>
      </div>
    </Modal>
  );
}

function OrgDetailModal({ orgId, onClose, onReload }) {
  const [confirmNode, ask] = useConfirm();
  const [promptNode, askText] = usePrompt();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});

  const load = () => {
    platform.orgDetail(orgId).then(d => {
      setData(d);
      setForm({
        name: d.organization.name || '',
        subscription_status: d.organization.subscription_status || '',
        plan_type: d.organization.plan_type || '',
        max_users: d.organization.max_users || 1,
        storage_quota_mb: d.organization.storage_quota_mb || 5120,
        trial_ends_at: d.organization.trial_ends_at?.slice(0, 10) || '',
        subscription_ends_at: d.organization.subscription_ends_at?.slice(0, 10) || '',
        notes: d.organization.notes || '',
      });
    }).catch(e => setErr(e.message));
  };
  useEffect(load, [orgId]);

  const save = async () => {
    try {
      await platform.updateOrg(orgId, form);
      setEditing(false);
      load();
      onReload && onReload();
    } catch (e) { setErr(e.message); }
  };

  const extendTrial = async () => {
    const days = await askText({
      title: _t("Επέκταση trial"),
      label: _t("Πόσες ημέρες;"),
      defaultValue: '30',
      type: 'number',
      confirmLabel: _t("Επέκταση"),
    });
    if (!days) return;
    try {
      await platform.extendTrial(orgId, parseInt(days, 10));
      load(); onReload && onReload();
    } catch (e) { setErr(e.message); }
  };

  const toggleSuspend = async () => {
    try {
      if (data.organization.suspended) {
        await platform.unsuspend(orgId);
      } else {
        const reason = await askText({
          title: _t("Αναστολή λειτουργίας"),
          message: _t("Η εταιρεία {0} δεν θα μπορεί να χρησιμοποιεί την εφαρμογή.", [data.organization.name]),
          label: _t("Λόγος"),
          defaultValue: _t("Καθυστέρηση πληρωμής"),
          confirmLabel: _t("Αναστολή"),
          danger: true,
        });
        if (reason == null) return;
        await platform.suspend(orgId, reason);
      }
      load(); onReload && onReload();
    } catch (e) { setErr(e.message); }
  };

  const extendOneYear = async () => {
    if (!await ask({ title: _t("Παράταση συνδρομής"), message: _t("Παράταση της συνδρομής κατά 1 έτος;"), confirmLabel: _t("Παράταση"), danger: false })) return;
    try {
      await platform.extendYears(orgId, 1);
      load(); onReload && onReload();
    } catch (e) { setErr(e.message); }
  };

  const deleteOrg = async () => {
    const c = await askText({
      title: _t("Οριστική διαγραφή εταιρείας"),
      message: _t("Διαγράφεται η «{0}» με όλα τα δεδομένα της.\n\nΗ ενέργεια ΔΕΝ αναιρείται.", [data.organization.name]),
      label: _t("Πληκτρολόγησε DELETE-{0} για επιβεβαίωση", [orgId]),
      placeholder: `DELETE-${orgId}`,
      mustMatch: `DELETE-${orgId}`,
      confirmLabel: _t("Οριστική διαγραφή"),
      danger: true,
    });
    if (c !== `DELETE-${orgId}`) return;
    try {
      await platform.deleteOrg(orgId);
      onReload && onReload();
      onClose();
    } catch (e) { setErr(e.message); }
  };

  const [showAddUser, setShowAddUser] = useState(false);

  const deleteUser = async (userId, email) => {
    if (!await ask({ title: _t("Διαγραφή χρήστη"), message: _t("Διαγραφή του χρήστη {0}; Η ενέργεια δεν αναιρείται.", [email]), confirmLabel: _t("Διαγραφή") })) return;
    try {
      await platform.deleteUser(userId);
      load();
    } catch (e) { setErr(e.message); }
  };

  const toggleUserActive = async (u) => {
    try {
      await platform.updateUser(u.id, { is_active: !u.is_active });
      load();
    } catch (e) { setErr(e.message); }
  };

  // Εκκαθάριση λογαριασμών (11/11): ορίζεται ΜΟΝΟ από εδώ, όχι από το γραφείο
  const toggleUserEkk = async (u) => {
    const on = !u.ekkatharisi;
    if (!await ask({
      title: on ? _t("Πρόσβαση στην εκκαθάριση") : _t("Αφαίρεση πρόσβασης"),
      message: on
        ? _t("Ο χρήστης {0} θα βλέπει την εκκαθάριση λογαριασμών (μερίδια εταίρων). Συνέχεια;", [u.email])
        : _t("Ο χρήστης {0} δεν θα βλέπει πλέον την εκκαθάριση. Ισχύει αμέσως.", [u.email]),
      confirmLabel: on ? _t("Παραχώρηση") : _t("Αφαίρεση"), danger: !on,
    })) return;
    try {
      await platform.updateUser(u.id, { ekkatharisi: on });
      load();
    } catch (e) { setErr(e.message); }
  };

  const resetUserPassword = async (u) => {
    const pwd = await askText({
      title: _t("Νέο password"),
      message: _t("Ορίζεται νέο password για τον χρήστη {0}.", [u.email]),
      label: _t("Password (τουλάχιστον 8 χαρακτήρες)"),
      type: 'password',
      minLength: 8,
      confirmLabel: _t("Αλλαγή"),
    });
    if (!pwd || pwd.length < 8) return;
    try {
      await platform.updateUser(u.id, { password: pwd });
      await ask({
        title: _t("Έγινε"),
        message: _t("Το password άλλαξε."),
        hideConfirm: true,
        cancelLabel: _t("Κλείσιμο"),
      });
    } catch (e) { setErr(e.message); }
  };

  if (!data) return <Modal title={_t("Φόρτωση...")} onClose={onClose}><div>{_t("Φόρτωση")}</div></Modal>;
  const o = data.organization;

  return (
    <Modal title={o.name} onClose={onClose} size="xl" actions={<>
      <button className="btn btn-secondary" onClick={onClose}>{_t("Κλείσιμο")}</button>
      {!editing && <button className="btn btn-sm" onClick={extendTrial}>{_t("+ Trial ημέρες")}</button>}
      {!editing && <button className="btn btn-sm btn-info" onClick={extendOneYear}>{_t("+ 1 έτος")}</button>}
      {!editing && <button className={`btn btn-sm ${o.suspended ? '' : 'btn-danger'}`} onClick={toggleSuspend}>{o.suspended ? _t("Επανενεργοποίηση") : 'Suspend'}</button>}
      {!editing && <button className="btn btn-sm btn-danger" onClick={deleteOrg}>{_t("🗑 Διαγραφή")}</button>}
      {editing ? <button className="btn" onClick={save}>{_t("Αποθήκευση")}</button> : <button className="btn" onClick={() => setEditing(true)}>{_t("Επεξεργασία")}</button>}
    </>}>
      {err && <div className="error">{err}</div>}

      <div className="form-grid-2" style={{ marginBottom: 20 }}>
        <div><strong>Slug:</strong> {o.slug}</div>
        <div><strong>{_t("Δημιουργήθηκε:")}</strong> {fmtDate(o.created_at)}</div>
        <div><strong>Billing email:</strong> {o.billing_email || '—'}</div>
        <div><strong>Billing AFM:</strong> {o.billing_afm || '—'}</div>
        <div><strong>Partner:</strong> {o.partner_name ? `${o.partner_name} (${o.partner_commission_rate}%)` : '—'}</div>
        <div><strong>Visibility:</strong> {o.visibility_mode || 'shared'}</div>
      </div>

      {editing && (
        <div className="section" style={{ marginBottom: 20 }}>
          <h3>{_t("Επεξεργασία")}</h3>
          <div className="form-grid-2">
            <div className="form-group"><label>{_t("Όνομα")}</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div className="form-group"><label>Plan type</label>
              <select value={form.plan_type} onChange={e => setForm(f => ({ ...f, plan_type: e.target.value }))}>
                <option value="solo">Solo</option>
                <option value="partnership_shared">Partnership Shared</option>
                <option value="partnership_private">Partnership Private</option>
                <option value="law_firm">Law Firm</option>
              </select>
            </div>
            <div className="form-group"><label>{_t("Κατάσταση")}</label>
              <select value={form.subscription_status} onChange={e => setForm(f => ({ ...f, subscription_status: e.target.value }))}>
                <option value="trial">Trial</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div className="form-group"><label>{_t("Max χρήστες")}</label><input type="number" value={form.max_users} onChange={e => setForm(f => ({ ...f, max_users: parseInt(e.target.value) }))} /></div>
            <div className="form-group"><label>Storage quota (MB)</label><input type="number" value={form.storage_quota_mb} onChange={e => setForm(f => ({ ...f, storage_quota_mb: parseInt(e.target.value) }))} /></div>
            <div className="form-group"><label>Trial ends</label><DateInput value={form.trial_ends_at} onChange={e => setForm(f => ({ ...f, trial_ends_at: e.target.value }))} /></div>
            <div className="form-group"><label>Subscription ends</label><DateInput value={form.subscription_ends_at} onChange={e => setForm(f => ({ ...f, subscription_ends_at: e.target.value }))} /></div>
          </div>
          <div className="form-group"><label>{_t("Σημειώσεις")}</label><textarea rows="2" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>{_t("Χρήστες (")}{data.users.length})</h3>
        <button className="btn btn-sm btn-success" onClick={() => setShowAddUser(true)}>{_t("+ Νέος χρήστης")}</button>
      </div>
      <table className="table" style={{ marginBottom: 20 }}>
        <thead><tr><th>Email</th><th>{_t("Όνομα")}</th><th>{_t("Ρόλος")}</th><th>{_t("Ενεργός")}</th><th title={_t("Πρόσβαση στην εκκαθάριση λογαριασμών")}>{_t("Εκκαθάριση")}</th><th>{_t("Ενέργειες")}</th></tr></thead>
        <tbody>{data.users.map(u => (
          <tr key={u.id}>
            <td>{u.email}</td>
            <td>{u.first_name} {u.last_name}</td>
            <td>{u.role} {u.is_platform_admin && <span style={{ color: '#805ad5', fontSize: 12 }}>(platform)</span>}</td>
            <td><input type="checkbox" checked={u.is_active} onChange={() => toggleUserActive(u)} /></td>
            <td><input type="checkbox" checked={!!u.ekkatharisi} onChange={() => toggleUserEkk(u)} /></td>
            <td style={{ fontSize: 12 }}>
              <button className="btn btn-sm" onClick={() => resetUserPassword(u)}>Reset PW</button>
              {' '}
              <button className="btn btn-sm btn-danger" onClick={() => deleteUser(u.id, u.email)}>{_t("Διαγραφή")}</button>
            </td>
          </tr>
        ))}</tbody>
      </table>
      {showAddUser && <AddUserModal orgId={orgId} onClose={() => setShowAddUser(false)} onAdded={load} />}

      <h3>{_t("Συνδρομές (")}{data.subscriptions.length})</h3>
      <table className="table" style={{ marginBottom: 20 }}>
        <thead><tr><th>Plan</th><th>{_t("Ποσό")}</th><th>{_t("Περίοδος")}</th><th>{_t("Κατάσταση")}</th><th>Viva Order</th></tr></thead>
        <tbody>{data.subscriptions.map(s => <tr key={s.aa}><td>{s.plan_code}</td><td>{fmtCurrency(s.amount_gross)}</td><td>{fmtDate(s.period_start)} – {fmtDate(s.period_end)}</td><td>{statusBadge(s.status)}</td><td style={{ fontSize: 12 }}>{s.viva_order_code || '—'}</td></tr>)}</tbody>
      </table>

      <h3>Activity log ({data.activity_log.length})</h3>
      <div style={{ maxHeight: 200, overflow: 'auto', background: '#f7fafc', padding: 8, borderRadius: 4, fontSize: 12, fontFamily: 'monospace' }}>
        {data.activity_log.map(a => <div key={a.aa}>{fmtDateTime(a.created_at)} — <strong>{a.action}</strong> {_t("από")} {a.admin_email}</div>)}
      </div>
      {confirmNode}
      {promptNode}
    </Modal>
  );
}

// ==================== ADD USER MODAL ====================
function AddUserModal({ orgId, onClose, onAdded }) {
  const [f, setF] = useState({ email: '', password: '', first_name: '', last_name: '', role: 'lawyer', is_active: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await platform.createOrgUser(orgId, f);
      onAdded(); onClose();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Modal title={_t("Νέος χρήστης")} onClose={onClose} actions={<>
      <button className="btn btn-secondary" onClick={onClose}>{_t("Άκυρο")}</button>
      <button className="btn btn-success" onClick={submit} disabled={busy}>{busy ? _t("Προσθήκη...") : _t("Προσθήκη")}</button>
    </>}>
      {err && <div className="error">{err}</div>}
      <div className="form-grid-2">
        <div className="form-group"><label>Email*</label><input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
        <div className="form-group"><label>Password* (min 8)</label><input type="text" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
        <div className="form-group"><label>{_t("Όνομα")}</label><input value={f.first_name} onChange={e => setF({ ...f, first_name: e.target.value })} /></div>
        <div className="form-group"><label>{_t("Επώνυμο")}</label><input value={f.last_name} onChange={e => setF({ ...f, last_name: e.target.value })} /></div>
        <div className="form-group"><label>{_t("Ρόλος")}</label>
          <select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>
            <option value="admin">Admin</option>
            <option value="lawyer">{_t("Δικηγόρος")}</option>
            <option value="secretary">{_t("Γραμματεία")}</option>
          </select>
        </div>
        <div className="form-group"><label><input type="checkbox" checked={f.is_active} onChange={e => setF({ ...f, is_active: e.target.checked })} /> {_t("Ενεργός")}</label></div>
      </div>
    </Modal>
  );
}

// ==================== PARTNERS TAB ====================
function PartnersTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [showNew, setShowNew] = useState(false);

  const load = () => {
    setLoading(true);
    platform.partners().then(d => setRows(d.data || [])).catch(e => setErr(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2>Partners ({rows.length})</h2>
        <button className="btn" onClick={() => setShowNew(true)}>{_t("+ Νέος partner")}</button>
      </div>
      {err && <div className="error">{err}</div>}
      {loading ? <div className="empty-state">{_t("Φόρτωση...")}</div> : (
        <table className="table">
          <thead><tr><th>Code</th><th>{_t("Όνομα")}</th><th>Email</th><th>Commission %</th><th>{_t("Οργανισμοί")}</th><th>{_t("Σύνολο commission")}</th><th>{_t("Οφείλεται")}</th><th>{_t("Ενεργός")}</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.aa}>
                <td><strong>{r.code}</strong></td>
                <td>{r.full_name}</td>
                <td style={{ fontSize: 12 }}>{r.email || '—'}</td>
                <td>{Number(r.commission_rate).toFixed(2)}%</td>
                <td>{r.org_count}</td>
                <td>{fmtCurrency(r.commission_total)}</td>
                <td style={{ color: r.commission_owed > 0 ? '#e53e3e' : '#718096' }}>{fmtCurrency(r.commission_owed)}</td>
                <td>{r.active ? '✓' : '✗'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {showNew && <NewPartnerModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
    </div>
  );
}

function NewPartnerModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ code: '', full_name: '', email: '', phone: '', afm: '', commission_rate: 10, iban: '', notes: '' });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true); setErr('');
    try { await platform.createPartner(form); onCreated(); }
    catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  };
  const c = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  return (
    <Modal title={_t("Νέος partner")} onClose={onClose} actions={<>
      <button className="btn btn-secondary" onClick={onClose}>{_t("Ακύρωση")}</button>
      <button className="btn" onClick={save} disabled={saving}>{saving ? _t("Δημιουργία...") : _t("Δημιουργία")}</button>
    </>}>
      {err && <div className="error">{err}</div>}
      <div className="form-grid-2">
        <div className="form-group"><label>Code *</label><input value={form.code} onChange={c('code')} placeholder={_t("π.χ. PART001")} /></div>
        <div className="form-group"><label>{_t("Ονοματεπώνυμο *")}</label><input value={form.full_name} onChange={c('full_name')} /></div>
        <div className="form-group"><label>Email</label><input type="email" value={form.email} onChange={c('email')} /></div>
        <div className="form-group"><label>{_t("Τηλέφωνο")}</label><input value={form.phone} onChange={c('phone')} /></div>
        <div className="form-group"><label>{TERM.afm}</label><input value={form.afm} onChange={c('afm')} /></div>
        <div className="form-group"><label>Commission %</label><input type="number" step="0.5" value={form.commission_rate} onChange={c('commission_rate')} /></div>
        <div className="form-group" style={{ gridColumn: 'span 2' }}><label>{_t("IBAN (για πληρωμή commission)")}</label><input value={form.iban} onChange={c('iban')} /></div>
      </div>
      <div className="form-group"><label>{_t("Σημειώσεις")}</label><textarea rows="2" value={form.notes} onChange={c('notes')} /></div>
    </Modal>
  );
}

// ==================== SUBSCRIPTIONS TAB ====================
function SubscriptionsTab() {
  const [confirmNode, ask] = useConfirm();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    platform.subscriptions().then(d => setRows(d.data || [])).catch(e => setErr(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const markPaid = async (id) => {
    if (!await ask({ title: _t("Καταβολή commission"), message: _t("Επιβεβαιώνεις ότι το commission καταβλήθηκε στον partner;"), confirmLabel: _t("Ναι, καταβλήθηκε"), danger: false })) return;
    try { await platform.markCommissionPaid(id); load(); }
    catch (e) { setErr(e.message); }
  };

  return (
    <div>
      <h2>{_t("Συνδρομές (")}{rows.length})</h2>
      {err && <div className="error">{err}</div>}
      {loading ? <div className="empty-state">{_t("Φόρτωση...")}</div> : (
        <table className="table">
          <thead><tr><th>{_t("Οργανισμός")}</th><th>Plan</th><th>{_t("Ποσό")}</th><th>{_t("Περίοδος")}</th><th>{_t("Κατάσταση")}</th><th>Partner</th><th>Commission</th><th>{_t("Πληρώθηκε;")}</th><th></th></tr></thead>
          <tbody>
            {rows.map(s => (
              <tr key={s.aa}>
                <td>{s.organization_name}</td>
                <td style={{ fontSize: 12 }}>{s.plan_code}</td>
                <td>{fmtCurrency(s.amount_gross)}</td>
                <td style={{ fontSize: 12 }}>{fmtDate(s.period_start)} – {fmtDate(s.period_end)}</td>
                <td>{statusBadge(s.status)}</td>
                <td>{s.partner_name || '—'}</td>
                <td>{fmtCurrency(s.commission_amount)}</td>
                <td>{s.commission_paid ? '✓ ' + fmtDate(s.commission_paid_at) : (s.partner_id ? '✗' : '—')}</td>
                <td>{s.partner_id && !s.commission_paid && <button className="btn btn-sm" onClick={() => markPaid(s.aa)}>{_t("✓ Πληρώθηκε")}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {confirmNode}
    </div>
  );
}


// ==================== PLANS TAB ====================
// Δεν υπήρχε καθόλου: τα endpoints /api/platform/plans υπήρχαν στο backend και
// οι κλήσεις στο api.js, αλλά καμία οθόνη δεν τα καλούσε. Χωρίς αυτήν, οι τιμές
// έμεναν στο 0 και το checkout απαντούσε «Το πλάνο δεν έχει έγκυρη τιμή».

function money(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(2) + ' €' : '—';
}

function PlanModal({ plan, onClose, onSaved }) {
  const [form, setForm] = useState({
    name:                plan.name || '',
    price_per_user_year: plan.price_per_user_year ?? plan.price_year ?? '',
    min_users:           plan.min_users ?? 1,
    max_users_allowed:   plan.max_users_allowed ?? plan.max_users ?? 1,
    storage_quota_mb:    plan.storage_quota_mb ?? 5120,
    vat_rate:            plan.vat_rate ?? DEFAULT_VAT,
    description:         plan.description || '',
    active:              plan.active !== false,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const perUser = Number(form.price_per_user_year) || 0;
  const minU    = Number(form.min_users) || 1;
  const maxU    = Number(form.max_users_allowed) || minU;
  const vat     = Number(form.vat_rate) || 0;
  const netMin  = perUser * minU;
  const netMax  = perUser * maxU;
  const grossMin = netMin * (1 + vat / 100);
  const grossMax = netMax * (1 + vat / 100);

  const save = async () => {
    setErr('');
    if (!(perUser > 0)) { setErr(_t("Η τιμή ανά χρήστη πρέπει να είναι μεγαλύτερη από μηδέν, αλλιώς η αγορά αποτυγχάνει.")); return; }
    if (maxU < minU)    { setErr(_t("Ο μέγιστος αριθμός χρηστών δεν μπορεί να είναι μικρότερος από τον ελάχιστο.")); return; }
    setSaving(true);
    try {
      await platform.updatePlan(plan.aa, {
        name: form.name,
        price_per_user_year: perUser,
        min_users: minU,
        max_users_allowed: maxU,
        max_users: maxU,
        storage_quota_mb: Number(form.storage_quota_mb) || 0,
        vat_rate: vat,
        description: form.description,
        active: !!form.active,
      });
      onSaved();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  };

  return (
    <Modal
      title={_t("Πλάνο — {0}", [plan.code])}
      onClose={onClose}
      actions={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{_t("Ακύρωση")}</button>
          <button type="button" className="btn" onClick={save} disabled={saving}>
            {saving ? _t("Αποθήκευση...") : _t("Αποθήκευση")}
          </button>
        </>
      }
    >
      {err && <div className="error">{err}</div>}

      <div className="form-group">
        <label>{_t("Ονομασία")}</label>
        <input value={form.name} onChange={e => set('name', e.target.value)} />
      </div>

      <div className="form-grid-3">
        <div className="form-group">
          <label>{_t("Τιμή ανά χρήστη / έτος (χωρίς ΦΠΑ)")}</label>
          <input type="number" min="0" step="0.01"
                 value={form.price_per_user_year}
                 onChange={e => set('price_per_user_year', e.target.value)} />
        </div>
        <div className="form-group">
          <label>{_t("ΦΠΑ %")}</label>
          <input type="number" min="0" max="100" step="0.5"
                 value={form.vat_rate} onChange={e => set('vat_rate', e.target.value)} />
        </div>
        <div className="form-group">
          <label>{_t("Αποθηκευτικός χώρος (MB)")}</label>
          <input type="number" min="0" step="512"
                 value={form.storage_quota_mb} onChange={e => set('storage_quota_mb', e.target.value)} />
        </div>
      </div>

      <div className="form-grid-2">
        <div className="form-group">
          <label>{_t("Ελάχιστοι χρήστες")}</label>
          <input type="number" min="1" value={form.min_users}
                 onChange={e => set('min_users', e.target.value)} />
        </div>
        <div className="form-group">
          <label>{_t("Μέγιστοι χρήστες")}</label>
          <input type="number" min="1" value={form.max_users_allowed}
                 onChange={e => set('max_users_allowed', e.target.value)} />
        </div>
      </div>

      <div className="form-group">
        <label>{_t("Περιγραφή")}</label>
        <input value={form.description} onChange={e => set('description', e.target.value)} />
      </div>

      <label className="filter-check" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={!!form.active}
               onChange={e => set('active', e.target.checked)} />
        {_t("Ενεργό — εμφανίζεται στη σελίδα συνδρομής")}
      </label>

      <div style={{
        background: '#EBF8FF', border: '1px solid #BEE3F8', borderRadius: 6,
        padding: 12, fontSize: 13, color: '#2A4365',
      }}>
        <strong>{_t("Τι θα χρεωθεί ο πελάτης")}</strong>
        <div style={{ marginTop: 6 }}>
          {minU} {minU === 1 ? _t("χρήστης") : _t("χρήστες")}: {money(netMin)} {_t("+ ΦΠΑ")} {vat}% = <strong>{money(grossMin)}</strong>
        </div>
        {maxU !== minU && (
          <div>
            {maxU} {_t("χρήστες:")} {money(netMax)} {_t("+ ΦΠΑ")} {vat}% = <strong>{money(grossMax)}</strong>
          </div>
        )}
      </div>
    </Modal>
  );
}

function PlansTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(null);

  const load = () => {
    setLoading(true);
    platform.plans()
      .then(d => setRows(d?.data || []))
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const withoutPrice = rows.filter(r => !(Number(r.price_per_user_year ?? r.price_year) > 0));

  if (loading) return <div className="empty-state">{_t("Φόρτωση...")}</div>;

  return (
    <div>
      {err && <div className="error">{err}</div>}

      {withoutPrice.length > 0 && (
        <div className="error" style={{ background: '#FEEBC8', color: '#744210', borderColor: '#FBD38D' }}>
          {withoutPrice.length === 1
            ? _t("1 πλάνο δεν έχει τιμή")
            : _t("{0} πλάνα δεν έχουν τιμή", [withoutPrice.length])}{_t(". Όσο η τιμή είναι μηδέν, η αγορά αποτυγχάνει με μήνυμα «Το πλάνο δεν έχει έγκυρη τιμή».")}
        </div>
      )}

      <table className="table">
        <thead>
          <tr>
            <th>{_tc("plan", "Κωδικός")}</th>
            <th>{_t("Ονομασία")}</th>
            <th style={{ width: 150 }}>{_t("Τιμή / χρήστη / έτος")}</th>
            <th style={{ width: 120 }}>{_t("Χρήστες")}</th>
            <th style={{ width: 80 }}>{_t("ΦΠΑ")}</th>
            <th style={{ width: 110 }}>{_t("Χώρος")}</th>
            <th style={{ width: 90 }}>{_t("Κατάσταση")}</th>
            <th style={{ width: 1 }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const per = Number(r.price_per_user_year ?? r.price_year);
            const min = Number(r.min_users || 1);
            const max = Number(r.max_users_allowed || r.max_users || min);
            return (
              <tr key={r.aa} className="clickable" onClick={() => setEditing(r)}>
                <td><code>{r.code}</code></td>
                <td><strong>{r.name}</strong></td>
                <td>
                  {per > 0
                    ? money(per)
                    : <span style={{ color: '#C53030', fontWeight: 600 }}>{_t("χωρίς τιμή")}</span>}
                </td>
                <td>{min === max ? min : `${min}–${max}`}</td>
                <td>{Number(r.vat_rate ?? DEFAULT_VAT)}%</td>
                <td>{Math.round((r.storage_quota_mb || 0) / 1024)} GB</td>
                <td>
                  {r.active !== false
                    ? <span style={{ color: '#38A169' }}>{_t("Ενεργό")}</span>
                    : <span style={{ color: '#718096' }}>{_t("Ανενεργό")}</span>}
                </td>
                <td onClick={e => e.stopPropagation()}>
                  <button className="btn btn-sm btn-secondary" onClick={() => setEditing(r)}>{_t("Επεξ.")}</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {editing && (
        <PlanModal plan={editing} onClose={() => setEditing(null)} onSaved={load} />
      )}
    </div>
  );
}

// ==================== CO-ADMINS TAB ====================
function AdminsTab() {
  const [confirmNode, ask] = useConfirm();
  const [promptNode, askText] = usePrompt();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const load = () => platform.admins().then(d => setRows(d.data || [])).catch(e => setErr(e.message));
  useEffect(load, []);

  const grant = async () => {
    const email = await askText({
      title: _t("Νέος co-admin"),
      label: _t("Email του χρήστη"),
      type: 'email',
      placeholder: 'name@example.gr',
      confirmLabel: _t("Απόδοση δικαιώματος"),
    });
    if (!email) return;
    try { await platform.grantAdmin(email); load(); }
    catch (e) { setErr(e.message); }
  };

  const revoke = async (userId, email) => {
    if (!await ask({ title: _t("Αφαίρεση co-admin"), message: _t("Αφαίρεση του δικαιώματος co-admin από {0};", [email]), confirmLabel: _t("Αφαίρεση") })) return;
    try { await platform.revokeAdmin(userId); load(); }
    catch (e) { setErr(e.message); }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2>Co-admins ({rows.length})</h2>
        <button className="btn" onClick={grant}>{_t("+ Νέος co-admin")}</button>
      </div>
      {err && <div className="error">{err}</div>}
      <table className="table">
        <thead><tr><th>Email</th><th>{_t("Όνομα")}</th><th>{_t("Οργανισμός")}</th><th>{_tc("col", "Δημιουργία")}</th><th></th></tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id}>
              <td><strong>{r.email}</strong></td>
              <td>{r.first_name} {r.last_name}</td>
              <td style={{ fontSize: 12 }}>{r.organization_name}</td>
              <td style={{ fontSize: 12 }}>{fmtDate(r.created_at)}</td>
              <td><button className="btn btn-sm btn-danger" onClick={() => revoke(r.id, r.email)}>{_t("Αφαίρεση")}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {confirmNode}
      {promptNode}
    </div>
  );
}

// ==================== ΑΙΤΗΜΑΤΑ ΓΡΑΦΕΙΩΝ ====================
// Από τον βοηθό διορθώσεων των γραφείων. Κάθε αίτημα γίνεται και issue στο
// GitHub και στέλνεται email ειδοποίησης (ADMIN_NOTIFY_EMAIL).
const AIT_KIND = { feature: 'Νέα λειτουργία', bug: 'Σφάλμα', data: 'Διόρθωση δεδομένων' };
const AIT_ST = ['sent', 'in_progress', 'done', 'rejected'];
const AIT_LABEL = { sent: 'Νέο', in_progress: 'Σε εξέλιξη', done: 'Ολοκληρώθηκε', rejected: 'Απορρίφθηκε' };

function AitimataTab() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [notes, setNotes] = useState({});

  const load = () => {
    setLoading(true);
    platform.aitimata(filter).then(d => setRows(d.aitimata || [])).catch(e => setErr(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, [filter]);

  const save = async (id, body) => {
    setErr('');
    try { await platform.updateAitima(id, body); load(); } catch (e) { setErr(e.message); }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{_t("Αιτήματα γραφείων")} ({rows.length})</h2>
        <select className="filter-select" value={filter} onChange={e => setFilter(e.target.value)} style={{ height: 36 }}>
          <option value="open">{_t("Ανοιχτά")}</option>
          <option value="done">{_t("Κλεισμένα")}</option>
          <option value="all">{_t("Όλα")}</option>
        </select>
      </div>
      {err && <div className="error">{err}</div>}
      {loading ? <div className="empty-state">{_t("Φόρτωση...")}</div> : !rows.length ? <div className="empty-state">{_t("Κανένα αίτημα.")}</div> : (
        <table className="table">
          <thead><tr>
            <th style={{ width: 140 }}>{_t("Ημερομηνία")}</th><th style={{ width: 170 }}>{_t("Οργανισμός")}</th><th style={{ width: 130 }}>{_t("Είδος")}</th>
            <th>{_t("Τίτλος")}</th><th style={{ width: 70 }}>GitHub</th><th style={{ width: 150 }}>{_t("Κατάσταση")}</th>
          </tr></thead>
          <tbody>
            {rows.map(a => (
              <tr key={a.id}>
                <td style={{ verticalAlign: 'top' }}>{fmtDateTime(a.sent_at)}</td>
                <td style={{ verticalAlign: 'top' }}>{a.organization}<div style={{ fontSize: 12, color: 'var(--gray-600)' }}>{a.user_email}</div></td>
                <td style={{ verticalAlign: 'top' }}>{_t(AIT_KIND[a.kind] || a.kind)}</td>
                <td style={{ verticalAlign: 'top' }}>
                  <button type="button" onClick={() => setOpenId(openId === a.id ? null : a.id)} style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'var(--gray-800)' }}>
                    <strong>#{a.id}</strong> {a.title} <span style={{ color: 'var(--blue-500)' }}>{openId === a.id ? '▲' : '▼'}</span>
                  </button>
                  {openId === a.id && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'var(--gray-700)' }}>{a.body}</div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
                        <input placeholder={_t("Σημείωση προς το γραφείο")} value={notes[a.id] ?? a.platform_note ?? ''} onChange={e => setNotes(n => ({ ...n, [a.id]: e.target.value }))}
                          style={{ flex: 1, height: 36, margin: 0 }} />
                        <button className="btn btn-sm" style={{ height: 36 }} onClick={() => save(a.id, { platform_note: notes[a.id] ?? a.platform_note ?? '' })}>{_t("Αποθήκευση")}</button>
                      </div>
                    </div>
                  )}
                </td>
                <td style={{ verticalAlign: 'top' }}>{a.github_url ? <a href={a.github_url} target="_blank" rel="noreferrer">#{a.github_url.split('/').pop()}</a> : '—'}</td>
                <td style={{ verticalAlign: 'top' }}>
                  <select value={a.status} onChange={e => save(a.id, { status: e.target.value })} style={{ height: 32, width: '100%' }}>
                    {AIT_ST.map(s => <option key={s} value={s}>{_t(AIT_LABEL[s])}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ==================== ΚΟΣΤΟΣ AI ====================
// Βοηθός διορθώσεων + OCR, ανά γραφείο. Εκτίμηση από τα tokens που
// καταγράφονται· η τελική χρέωση είναι αυτή του Anthropic Console.
const usd = (n) => new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(n || 0);
const num = (n) => new Intl.NumberFormat('el-GR').format(n || 0);

function AiUsageTab() {
  const [period, setPeriod] = useState('month');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    setData(null); setErr('');
    platform.aiUsage(period).then(setData).catch(e => setErr(e.message));
  }, [period]);
  const rows = data?.rows || [];
  const sum = (k) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const R = { textAlign: 'right', whiteSpace: 'nowrap' };
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{_t("Κόστος AI ανά γραφείο")}</h2>
        <select className="filter-select" value={period} onChange={e => setPeriod(e.target.value)} style={{ height: 36 }}>
          <option value="month">{_t("Τρέχων μήνας")}</option>
          <option value="prev">{_t("Προηγούμενος μήνας")}</option>
          <option value="3m">{_t("Τελευταίοι 3 μήνες")}</option>
          <option value="12m">{_t("Τελευταίοι 12 μήνες")}</option>
        </select>
      </div>
      {err && <div className="error">{err}</div>}
      {!data ? (!err && <div className="empty-state">{_t("Φόρτωση...")}</div>) : !rows.length ? <div className="empty-state">{_t("Καμία χρήση στην περίοδο.")}</div> : (
        <table className="table">
          <thead>
            <tr>
              <th>{_t("Οργανισμός")}</th>
              <th style={R}>{_t("Βοηθός: κλήσεις")}</th><th style={R}>{_t("Βοηθός: tokens")}</th><th style={R}>{_t("Βοηθός")}</th>
              <th style={R}>{_t("OCR: έγγραφα")}</th><th style={R}>OCR</th><th style={R}>{_t("Σύνολο")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td>{r.organization || `#${r.id}`}</td>
                <td style={R}>{num(r.voithos_calls)}</td>
                <td style={R}>{num(r.voithos_in + r.voithos_out)}</td>
                <td style={R}>{usd(r.voithos_usd)}</td>
                <td style={R}>{num(r.ocr_calls)}</td>
                <td style={R}>{usd(r.ocr_usd)}</td>
                <td style={{ ...R, fontWeight: 600 }}>{usd(r.total_usd)}</td>
              </tr>
            ))}
            <tr style={{ fontWeight: 700, borderTop: '2px solid var(--gray-400)' }}>
              <td>{_t("Σύνολο")}</td>
              <td style={R}>{num(sum('voithos_calls'))}</td>
              <td style={R}>{num(sum('voithos_in') + sum('voithos_out'))}</td>
              <td style={R}>{usd(sum('voithos_usd'))}</td>
              <td style={R}>{num(sum('ocr_calls'))}</td>
              <td style={R}>{usd(sum('ocr_usd'))}</td>
              <td style={R}>{usd(sum('total_usd'))}</td>
            </tr>
          </tbody>
        </table>
      )}
      {data && <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 8 }}>
        {_t("Εκτίμηση με")} ${data.price_in} / ${data.price_out} {_t("ανά εκατομμύριο tokens εισόδου / εξόδου. Η τελική χρέωση φαίνεται στο Anthropic Console.")}
      </div>}
    </div>
  );
}

// ==================== MAIN ====================
function PlatformAdmin({ user, onLogout, onOpenCaseSearch }) {
  if (!user?.is_platform_admin) {
    return <Layout user={user} onLogout={onLogout} onOpenCaseSearch={onOpenCaseSearch} title={_t("Πρόσβαση χωρίς δικαίωμα")}>
      <div className="error">{_t("Απαιτείται δικαίωμα platform admin. Επικοινώνησε με τον διαχειριστή.")}</div>
    </Layout>;
  }

  return (
    <Layout user={user} onLogout={onLogout} onOpenCaseSearch={onOpenCaseSearch} title="Platform Admin">
      <Tabs tabs={[
        { label: '📊 Dashboard',      content: <DashboardTab /> },
        { label: _t("🏢 Οργανισμοί"),     content: <OrganizationsTab /> },
        { label: _t("💰 Συνδρομές"),      content: <SubscriptionsTab /> },
        { label: _t("🏷️ Πλάνα"),          content: <PlansTab /> },
        { label: '🤝 Partners',        content: <PartnersTab /> },
        { label: '👤 Co-admins',      content: <AdminsTab /> },
        { label: _t("📨 Αιτήματα"),       content: <AitimataTab /> },
        { label: "🤖 AI",               content: <AiUsageTab /> },
      ]} />
    </Layout>
  );
}

export default PlatformAdmin;
