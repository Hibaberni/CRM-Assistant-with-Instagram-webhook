import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Bot, TrendingUp, Clock, Users, FileText, Link2, Activity } from 'lucide-react';
import api from '../lib/api';
import { useMyOrgs } from '../hooks/useMyOrgs';
import { useAuthStore } from '../store/authStore';

const roleTitles: Record<string, string> = {
  ADMIN: '📊 Vue globale (toutes les organisations)',
  MANAGER: '📊 Mes clients (projets supervisés)',
  CLIENT: '📊 Mes projets',
};

export default function Dashboard() {
  const { myManager } = useMyOrgs();
  const user = useAuthStore(s => s.user);
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [distribution, setDistribution] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Pour CLIENT : afficher le manager
  const [showManager, setShowManager] = useState<any>(null);

  useEffect(() => {
    if (myManager) setShowManager(myManager);
  }, [myManager]);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/stats'),
      api.get('/dashboard/distribution'),
      api.get('/dashboard/recent-activity'),
    ]).then(([s, d, a]) => {
      setStats(s.data);
      // Le backend renvoie maintenant { byStatus: [{ status, count }] }
      setDistribution(((d.data && d.data.byStatus) || []).map((x: any) => ({
        label: x.status.replace(/_/g, ' '),
        value: x.count,
      })));
      setRecentActivity(a.data || []);
      setError(null);
    }).catch((e: any) => {
      setError(e?.response?.data?.message || e?.message || 'Erreur de chargement');
    });
  }, []);

  const total = distribution.reduce((a: number, d: any) => a + d.value, 0) || 1;

  const cards = stats ? [
    { label: 'Conversations', value: stats.totalConversations.toString(), sub: `${stats.newConversations} nouvelles`, icon: MessageSquare, color: 'bg-blue-500', link: '/inbox' },
{ label: 'Résolution IA', value: stats.aiRate + '%', sub: `${stats.aiMessages} par IA`, icon: Bot, color: 'bg-purple-500', link: '/ai-monitor' },

    { label: 'Ventes', value: stats.sold.toString(), sub: `${stats.convRate}% conversion`, icon: TrendingUp, color: 'bg-green-500', link: '/inbox?filter=SOLD' },
{ label: 'En attente', value: stats.newConversations.toString(), sub: `${stats.assigned} assignées`, icon: Clock, color: 'bg-orange-500', link: '/inbox?filter=NEW' },
    { label: 'Utilisateurs', value: stats.usersCount.toString(), sub: 'inscrits', icon: Users, color: 'bg-indigo-500', link: '/settings/users' },
    { label: 'Documents', value: stats.docsCount.toString(), sub: 'base connaissances', icon: FileText, color: 'bg-teal-500', link: '/knowledge' },
    { label: 'Canaux', value: stats.channelsCount.toString(), sub: 'comptes connectés', icon: Link2, color: 'bg-pink-500', link: '/settings' },
    { label: 'Nouvelles 30j', value: (stats.recentConversations || 0).toString(), sub: 'créées ce mois-ci', icon: Activity, color: 'bg-cyan-500', link: '/inbox' },
  ] : [];

  return (
    <div className="p-6 overflow-y-auto h-full">
      {error && (
        <div className="mb-4 bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2">
          <span className="text-sm flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-white/80 hover:text-white">✕</button>
        </div>
      )}

      <h2 className="text-2xl font-bold mb-6 text-gray-800">{roleTitles[user?.role || 'CLIENT']}</h2>

      {/* Carte manager pour CLIENT */}
      {showManager && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3">
          <span className="text-2xl">👤</span>
          <div>
            <p className="font-medium text-green-800">Votre manager : <strong>{showManager.name}</strong></p>
            <p className="text-sm text-green-600">{showManager.email}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map((s: any) => (
          <div key={s.label} onClick={() => navigate(s.link)}
            className="bg-white rounded-xl p-5 shadow-sm border hover:shadow-md transition cursor-pointer hover:-translate-y-0.5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500 font-medium">{s.label}</span>
              <div className={`w-10 h-10 rounded-lg ${s.color} flex items-center justify-center`}>
                <s.icon className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-800">{s.value}</p>
            <p className="text-xs text-gray-400 mt-1">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Users className="w-5 h-5 text-indigo-600" /> Distribution</h3>
          <div className="space-y-3">
            {distribution.map((item: any) => (
              <div key={item.label} onClick={() => navigate(`/inbox?filter=${item.label.toUpperCase().replace(/ /g, '_')}`)} className="cursor-pointer">
                <div className="flex justify-between text-sm mb-1">
                  <span className="capitalize">{item.label.toLowerCase()}</span>
                  <span className="font-medium">{item.value}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="bg-indigo-600 h-2 rounded-full transition-all" style={{ width: `${(item.value / total) * 100}%` }} />
                </div>
              </div>
            ))}
            {distribution.length === 0 && <p className="text-gray-400 text-sm text-center py-4">Aucune donnée</p>}
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Activity className="w-5 h-5 text-purple-600" /> Conversations récentes</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {recentActivity.map((log: any) => (
              <div key={log.id} className="text-xs p-2 rounded bg-gray-50">
                <span className="font-semibold text-purple-700">{log.customerName || 'Client'}</span>
                {log.orgName && <span className="text-gray-400 ml-2">{log.orgName}</span>}
                <span className="text-gray-400 float-right">{new Date(log.updatedAt).toLocaleString()}</span>
                <p className="text-gray-500 mt-1 truncate">{log.lastMessage || ''}</p>
              </div>
            ))}
            {recentActivity.length === 0 && <p className="text-gray-400 text-center py-4">Aucune activité</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
