import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { auth, startSessionKeepalive } from './api';
import CaseSearchModal from './components/CaseSearchModal';

import Login from './pages/Login';
import ForgotPassword from './pages/Auth/ForgotPassword';
import ResetPassword from './pages/Auth/ResetPassword';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';

import CasesList from './pages/Cases/CasesList';
import CaseNew from './pages/Cases/CaseNew';
import CaseEdit from './pages/Cases/CaseEdit';

import FysikaList from './pages/Fysika/FysikaList';
import FysikaEdit from './pages/Fysika/FysikaEdit';
import FysikaYpikootita from './pages/Fysika/FysikaYpikootita';
import NomikaList from './pages/Nomika/NomikaList';
import NomikaEdit from './pages/Nomika/NomikaEdit';
import PeopleList from './pages/People/PeopleList';
import Phonebook from './pages/Phonebook';
import Opponents from './pages/Opponents';
import RelatedPersons from './pages/RelatedPersons';

import Courts from './pages/Courts';

import CourtActionsCalendar from './pages/Reports/CourtActionsCalendar';
import TaskActionsCalendar from './pages/Reports/TaskActionsCalendar';

import Lists from './pages/Lists';
import Team from './pages/Team';
import OrganizationSettings from './pages/OrganizationSettings';
import InvoiceSeries from './pages/InvoiceSeries';
import InvoicesList from './pages/Invoices/InvoicesList';
import InvoiceEdit from './pages/Invoices/InvoiceEdit';
import Templates from './pages/Templates';
import SubscriptionSettings from './pages/SubscriptionSettings';
import { SubscriptionSuccess, SubscriptionFailure } from './pages/SubscriptionReturn';
import CaseAccess from './pages/CaseAccess';
import Signup from './pages/Signup';
import CourtsReport from './pages/Reports/CourtsReport';
import GdprSettings from './pages/GdprSettings';
import Diorthoseis from './pages/Diorthoseis';
import PlatformAdmin from './pages/PlatformAdmin';
import BulkTemplatesImport from './pages/BulkTemplatesImport';
import ReportPending from './pages/ReportPending';
import ReportHearings from './pages/ReportHearings';
import ReportTasks from './pages/ReportTasks';
import ReportFinanceAll from './pages/ReportFinanceAll';
import ReportTaxProperty from './pages/ReportTaxProperty';
import ReportClientsNationality from './pages/ReportClientsNationality';
import ReportClientsCaseType from './pages/ReportClientsCaseType';
import ReportBillingAnalysis from './pages/ReportBillingAnalysis';
import AccountsFolder from './pages/AccountsFolder';
import Ekkatharisi from './pages/Ekkatharisi';
import { _t } from './i18n';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCaseSearch, setShowCaseSearch] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const cachedUser = localStorage.getItem('user');
    if (!token) { setLoading(false); return; }
    if (cachedUser) {
      try { setUser(JSON.parse(cachedUser)); } catch { /* ignore */ }
    }
    auth.me()
      .then(data => {
        const remote = (data && data.user) ? data.user : data;
        let base = {};
        try { base = JSON.parse(localStorage.getItem('user') || '{}'); } catch { /* ignore */ }
        const merged = { ...base, ...(remote || {}) };
        localStorage.setItem('user', JSON.stringify(merged));
        setUser(merged);
      })
      .catch(() => {
        // ΔΕΝ σβήνουμε τη συνεδρία εδώ.
        //
        // Το request() έχει ήδη προσπαθήσει ανανέωση και, αν η συνεδρία ήταν
        // όντως άκυρη, έχει κάνει ανακατεύθυνση στο /login. Αν φτάσουμε εδώ
        // με αποθηκευμένο χρήστη, το σφάλμα ήταν δικτύου ή προσωρινό —
        // κρατάμε τον χειριστή μέσα αντί να τον πετάξουμε έξω.
        const cached = localStorage.getItem('user');
        if (!cached || !localStorage.getItem('token')) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Κρατά τη συνεδρία ζωντανή όσο η καρτέλα είναι ανοιχτή και ο χρήστης συνδεδεμένος.
  useEffect(() => {
    if (!user) return;
    return startSessionKeepalive();
  }, [user]);

  // Global keyboard shortcut: F3 = full case search
  useEffect(() => {
    if (!user) return;
    const onKey = (e) => {
      if (e.key === 'F3' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowCaseSearch(true);
      }
      if (e.key === 'Escape' && showCaseSearch) {
        setShowCaseSearch(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, showCaseSearch]);

  const handleLogin = (userData, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (loading) {
    return <div style={{ padding: 60, textAlign: 'center', color: '#4a5568' }}>{_t("Φόρτωση...")}</div>;
  }

  const guard = (Component, props = {}) =>
    user ? <Component user={user} onLogout={handleLogout} onOpenCaseSearch={() => setShowCaseSearch(true)} {...props} /> : <Navigate to="/login" replace />;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/settings/templates/bulk" element={<BulkTemplatesImport />} />
        <Route path="/login"    element={user ? <Navigate to="/dashboard" replace /> : <Login onLogin={handleLogin} />} />
        <Route path="/forgot-password" element={user ? <Navigate to="/dashboard" replace /> : <ForgotPassword />} />
        <Route path="/reset-password"  element={user ? <Navigate to="/dashboard" replace /> : <ResetPassword />} />
        <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register onLogin={handleLogin} />} />

        <Route path="/dashboard" element={guard(Dashboard)} />

        <Route path="/cases"     element={guard(CasesList)} />
        <Route path="/cases/new" element={guard(CaseNew)} />
        <Route path="/cases/:id" element={guard(CaseEdit)} />

        <Route path="/fysika"           element={guard(FysikaList)} />
        <Route path="/fysika/new"       element={guard(FysikaEdit)} />
        <Route path="/fysika/ypikootita" element={guard(FysikaYpikootita)} />
        <Route path="/fysika/:id"       element={guard(FysikaEdit)} />
        <Route path="/nomika"           element={guard(NomikaList)} />
        <Route path="/nomika/new"       element={guard(NomikaEdit)} />
        <Route path="/nomika/:id"       element={guard(NomikaEdit)} />
        <Route path="/lawyers"          element={guard(PeopleList, { kind: 'lawyers',          title: _t("Δικηγόροι Γραφείου") })} />
        <Route path="/opponents" element={guard(Opponents)} />
        <Route path="/related" element={guard(RelatedPersons)} />
        <Route path="/phonebook"        element={guard(Phonebook)} />

        <Route path="/courts" element={guard(Courts)} />

        <Route path="/reports/pending" element={guard(ReportPending)} />
        <Route path="/reports/hearings" element={guard(ReportHearings)} />
        <Route path="/reports/tasks" element={guard(ReportTasks)} />
        <Route path="/reports/finance" element={guard(ReportFinanceAll)} />
        <Route path="/reports/calendar-court"   element={guard(CourtActionsCalendar)} />
        <Route path="/reports/calendar-tasks"   element={guard(TaskActionsCalendar)} />

        <Route path="/lists" element={guard(Lists)} />
        <Route path="/team"  element={guard(Team)} />

        <Route path="/settings/organization" element={guard(OrganizationSettings)} />
        <Route path="/settings/invoice-series" element={guard(InvoiceSeries)} />
        <Route path="/settings/templates" element={guard(Templates)} />
        <Route path="/settings/subscription" element={guard(SubscriptionSettings)} />
        <Route path="/subscription/success" element={guard(SubscriptionSuccess)} />
        <Route path="/subscription/failure" element={guard(SubscriptionFailure)} />
        <Route path="/cases/:id/access" element={guard(CaseAccess)} />
        <Route path="/reports/courts" element={guard(CourtsReport)} />
        <Route path="/reports/tax-property" element={guard(ReportTaxProperty)} />
        <Route path="/reports/clients-nationality" element={guard(ReportClientsNationality)} />
        <Route path="/reports/clients-case-type" element={guard(ReportClientsCaseType)} />
        <Route path="/reports/billing-analysis" element={guard(ReportBillingAnalysis)} />
        <Route path="/accounts" element={guard(AccountsFolder)} />
        <Route path="/ekkatharisi" element={guard(Ekkatharisi)} />
        <Route path="/settings/gdpr" element={guard(GdprSettings)} />
        <Route path="/settings/diorthoseis" element={guard(Diorthoseis)} />
        <Route path="/platform"            element={guard(PlatformAdmin)} />
        <Route path="/invoices"     element={guard(InvoicesList)} />
        <Route path="/invoices/:id" element={guard(InvoiceEdit)} />

        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      </Routes>
      {user && showCaseSearch && (
        <CaseSearchModal onClose={() => setShowCaseSearch(false)} />
      )}
    </BrowserRouter>
  );
}

export default App;
