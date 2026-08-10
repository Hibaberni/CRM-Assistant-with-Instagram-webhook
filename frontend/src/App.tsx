import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Login from './pages/Login';
import Inbox from './pages/Inbox';
import Dashboard from './pages/Dashboard';
import KnowledgeBase from './pages/KnowledgeBase';
import Settings from './pages/Settings';
import Notifications from './pages/Notifications';
import InstagramSettings from './pages/InstagramSettings';
import UsersSettings from './pages/UsersSettings';
import OrganizationsPage from './pages/OrganizationsPage';
import ManagerDashboard from './pages/ManagerDashboard';
import ClientDashboard from './pages/ClientDashboard';
import ClientDashboardStats from './pages/ClientDashboardStats';
import ClientManagement from './pages/ClientManagement';
import ClientsPage from './pages/ClientsPage';
import AiMonitor from './pages/AiMonitor';
import BillingAdmin from './pages/BillingAdmin';
import BillingOrg from './pages/BillingOrg';
import Profile from './pages/Profile';
import ClientPortal from './pages/ClientPortal';
import Layout from './layouts/DashboardLayout';
import ClientLayout from './layouts/ClientLayout';
import ClientLogin from './pages/ClientLogin';
import AgentStats from './pages/AgentStats';
import AdminConversations from './pages/AdminConversations';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore(s => s.token);
  return token ? <>{children}</> : <Navigate to="/login" />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/client-login" element={<ClientLogin />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/inbox" />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="knowledge" element={<KnowledgeBase />} />
          <Route path="settings" element={<Settings />} />
          <Route path="settings/instagram" element={<InstagramSettings />} />
          <Route path="settings/users" element={<UsersSettings />} />
          <Route path="organizations" element={<OrganizationsPage />} />
          <Route path="manager-dashboard" element={<ManagerDashboard />} />
          <Route path="client/:orgId" element={<ClientDashboard />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="client-stats" element={<ClientDashboardStats />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="clients/manage" element={<ClientManagement />} />
          <Route path="billing-admin" element={<BillingAdmin />} />
          <Route path="billing" element={<BillingOrg />} />
          <Route path="client-portal" element={<ClientPortal />} />
          <Route path="ai-monitor" element={<AiMonitor />} />
          <Route path="agent-stats" element={<AgentStats />} />
          <Route path="admin/conversations" element={<AdminConversations />} />
        </Route>
        <Route path="/client" element={<ProtectedRoute><ClientLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/client/portal" />} />
          <Route path="portal" element={<ClientPortal />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
