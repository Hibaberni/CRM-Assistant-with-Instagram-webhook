import { useState, useEffect } from 'react';
import { BarChart3, CheckCircle, XCircle, MessageSquare } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function AgentStats() {
  const user = useAuthStore(s => s.user);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    if (!user?.id) return;
    api.get(`/agent/stats/${user.id}`).then(r => setStats(r.data)).catch(() => {});
  }, [user]);

  if (!stats) return <div className="p-6 text-center text-gray-400">Chargement...</div>;

  const total = stats.aiAccepted + stats.aiRejected;
  const rate = total > 0 ? Math.round((stats.aiAccepted / total) * 100) : 0;

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><BarChart3 className="w-6 h-6 text-indigo-600" /> Mes statistiques</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <div className="flex items-center gap-3 mb-2"><MessageSquare className="w-5 h-5 text-blue-500" /><p className="text-sm text-gray-500">Conversations</p></div>
          <p className="text-3xl font-bold text-blue-600">{stats.conversationsHandled}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <div className="flex items-center gap-3 mb-2"><CheckCircle className="w-5 h-5 text-green-500" /><p className="text-sm text-gray-500">IA acceptée</p></div>
          <p className="text-3xl font-bold text-green-600">{stats.aiAccepted}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <div className="flex items-center gap-3 mb-2"><XCircle className="w-5 h-5 text-red-500" /><p className="text-sm text-gray-500">IA rejetée</p></div>
          <p className="text-3xl font-bold text-red-600">{stats.aiRejected}</p>
        </div>
      </div>
      <div className="bg-white rounded-xl p-5 border shadow-sm">
        <h3 className="font-semibold mb-3">Collaboration avec l'IA</h3>
        <div className="flex items-center gap-4 mb-3">
          <span className="text-sm">Taux d'acceptation</span>
          <span className="text-2xl font-bold text-indigo-600">{rate}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-4">
          <div className="bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 h-4 rounded-full transition-all" style={{ width: `${rate}%` }} />
        </div>
      </div>
    </div>
  );
}
