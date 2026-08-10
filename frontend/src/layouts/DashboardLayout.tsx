import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Inbox, LayoutDashboard, BookOpen, Users, Building2, UserCog,
  Activity, CreditCard, Settings, Bell, User, LogOut, MessagesSquare,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';

interface MenuItem {
  to: string;
  icon: any;
  label: string;
  roles: string[];   // qui voit cet item
  section?: string;  // 'settings' = en bas de la sidebar
}

const NAV_ITEMS: MenuItem[] = [
  { to: '/inbox', icon: Inbox, label: 'Boîte de réception', roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/dashboard', icon: LayoutDashboard, label: 'Tableau de bord', roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/knowledge', icon: BookOpen, label: 'Base de connaissances', roles: ['ADMIN', 'MANAGER', 'CLIENT'] },
  { to: '/clients', icon: Users, label: 'Clients', roles: ['ADMIN', 'MANAGER'] },
  { to: '/organizations', icon: Building2, label: 'Mes projets', roles: ['CLIENT'] },
  { to: '/settings/users', icon: UserCog, label: 'Utilisateurs', roles: ['ADMIN', 'MANAGER'] },
  { to: '/ai-monitor', icon: Activity, label: 'Moniteur IA', roles: ['ADMIN', 'MANAGER'] },

  { to: '/billing-admin', icon: CreditCard, label: 'Facturation (Admin)', roles: ['ADMIN'] },
{ to: '/billing', icon: CreditCard, label: 'Ma facturation', roles: ['MANAGER', 'CLIENT'] },

  { to: '/agent-stats', icon: Activity, label: 'Mon activité', roles: ['ADMIN', 'MANAGER'] },
  { to: '/admin/conversations', icon: MessagesSquare, label: 'Conversations Admin', roles: ['ADMIN'] },

  // Section bas de sidebar
  { to: '/notifications', icon: Bell, label: 'Notifications', roles: ['ADMIN', 'MANAGER', 'CLIENT'], section: 'settings' },
  { to: '/profile', icon: User, label: 'Mon profil', roles: ['ADMIN', 'MANAGER', 'CLIENT'], section: 'settings' },
  { to: '/settings', icon: Settings, label: 'Paramètres', roles: ['ADMIN', 'MANAGER', 'CLIENT'], section: 'settings' },
];

export default function DashboardLayout() {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const navigate = useNavigate();
  const location = useLocation();

  const role = user?.role || 'CLIENT';
  const items = NAV_ITEMS.filter(i => i.roles.includes(role));
  const mainItems = items.filter(i => i.section !== 'settings');
  const settingsItems = items.filter(i => i.section === 'settings');

  const handleLogout = () => { logout(); navigate('/login'); };

  const renderLink = (item: MenuItem) => {
    const Icon = item.icon;
    const active = location.pathname === item.to || location.pathname.startsWith(item.to + '/');
    return (
      <Link key={item.to} to={item.to}
        className={`flex items-center gap-3 px-4 py-2.5 text-sm w-full ${
          active ? 'bg-gray-800 text-blue-400' : 'text-gray-300 hover:bg-gray-800'
        }`}>
        <Icon size={18} /> {item.label}
      </Link>
    );
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-900 text-white flex flex-col shrink-0">
        <div className="p-4 text-xl font-bold border-b border-gray-800">CRM AI</div>

        <nav className="flex-1 overflow-y-auto py-4">
          {mainItems.map(renderLink)}
        </nav>

        <div className="border-t border-gray-800 py-4">
          {settingsItems.map(renderLink)}
          <button onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-gray-800 w-full">
            <LogOut size={18} /> Déconnexion
          </button>
        </div>
      </aside>

      {/* Contenu */}
      <main className="flex-1 overflow-hidden"><Outlet /></main>
    </div>
  );
}
