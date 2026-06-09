import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './state/auth';
import { ToastProvider } from './state/toast';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/Login';
import { HomePage } from './pages/Home';
import { LeadsPage } from './pages/Leads';
import { LeadDetailPage } from './pages/LeadDetail';
import { ContactsPage } from './pages/Contacts';
import { OperatorsPage } from './pages/Operators';
import { DealsPage } from './pages/Deals';

function Gate() {
  const { user } = useAuth();
  if (!user) return <LoginPage />;
  return <AppShell />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Gate />}>
              <Route index element={<HomePage />} />
              <Route path="leads" element={<LeadsPage />} />
              <Route path="leads/:id" element={<LeadDetailPage />} />
              <Route path="contacts" element={<ContactsPage />} />
              <Route path="operators" element={<OperatorsPage />} />
              <Route path="deals" element={<DealsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
