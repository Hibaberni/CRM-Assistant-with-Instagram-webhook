import { Outlet, useNavigate } from 'react-router-dom';
import { MessageSquare, LogOut, User } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export default function ClientLayout() {
  const logout = useAuthStore(s => s.logout);
  const navigate = useNavigate();

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="w-64 bg-white border-r flex flex-col">
        <div className="p-4 border-b">
          <h1 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600">
            Espace Client
          </h1>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <button
            onClick={() => navigate('/client-portal')}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-indigo-700 bg-indigo-50 w-full transition"
          >
            <MessageSquare className="w-5 h-5" /> Mes conversations
          </button>
          <button
            onClick={() => navigate('/profile')}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 w-full transition"
          >
            <User className="w-5 h-5" /> Mon profil
          </button>
        </nav>
        <div className="p-4 border-t">
          <button
            onClick={() => { logout(); navigate('/client-login'); }}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 w-full"
          >
            <LogOut className="w-5 h-5" /> Déconnexion
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-hidden"><Outlet /></main>
    </div>
  );
}
