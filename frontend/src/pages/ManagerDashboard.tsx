import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Bot, TrendingUp, Clock, BookOpen, Link2, Building2 } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function ManagerDashboard() {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const [stats, setStats] = useState<any>(null);
  const [distribution, setDistribution] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [myOrgIds, setMyOrgIds] = useState<string[]>([]);
  const [myOrgs, setMyOrgs] = useState<any[]>([]);

  // Charger les organisations assignées au manager
  useEffect(() => {
    if (!user?.id) return;
    api.get('/organizations').then(r => {
      const all = Array.isArray(r.data) ? r.data : [];
      const assigned = all.filter((o: any) => o.settings?.assignedManagerId === user.id);
      setMyOrgs(assigned);
      setMyOrgIds(assigned.map((o: any) => o.id));
    }).catch(() => {});
  }, [user]);

  // Charger les stats pour CHAQUE organisation assignée
  useEffect(() => {
    if (myOrgIds.length === 0) return;
    Promise.all([
      ...myOrgIds.map(id => api.get(`/dashboard/stats?orgId=${id}`)),
      ...myOrgIds.map(id => api.get(`/dashboard/distribution?orgId=${id}`)),
    ]).then(results => {
      const statsList = results.slice(0, myOrgIds.length);
      const distList = results.slice(myOrgIds.length);

      // Aggréger les stats (le backend renvoie aussi les alias legacy total/open/sold/aiCount...)
      const totalStats = statsList.reduce((acc: any, r: any) => ({
        total: (acc.total || 0) + (r.data.total || 0),
        open: (acc.open || 0) + (r.data.open || 0),
        closed: (acc.closed || 0) + (r.data.closed || 0),
        sold: (acc.sold || 0) + (r.data.sold || 0),
        aiCount: (acc.aiCount || 0) + (r.data.aiCount || 0),
        totalUsers: (acc.totalUsers || 0) + (r.data.usersCount || 0),
        totalDocuments: (acc.totalDocuments || 0) + (r.data.docsCount || 0),
        totalChannels: (acc.totalChannels || 0) + (r.data.channelsCount || 0),
        recentMessages7d: (acc.recentMessages7d || 0) + (r.data.recentConversations || 0),
      }), {});
      totalStats.aiRate = totalStats.total > 0 ? Math.round((totalStats.aiCount / totalStats.total) * 100) : 0;
      totalStats.conversionRate = totalStats.total > 0 ? Math.round((totalStats.sold / totalStats.total) * 100) : 0;
      totalStats.assigned = myOrgIds.length;
      totalStats.orgName = `Mes ${myOrgIds.length} clients`;
      setStats(totalStats);

      // Aggréger la distribution ({ byStatus: [{status, count}] })
      const distAgg: Record<string, number> = {};
      distList.forEach((r: any) => {
        (r.data?.byStatus || []).forEach((d: any) => { distAgg[d.status] = (distAgg[d.status] || 0) + d.count; });
      });
      setDistribution(Object.entries(distAgg).map(([label, value]) => ({ label, value })));
      setError(null);
    }).catch((e: any) => setError(e?.message || 'Erreur'));
  }, [myOrgIds]);

  const totalDist = distribution.reduce((a: number, d: any) => a + d.value, 0) || 1;

  const cards = stats ? [
    { label: 'Mes clients', value: myOrgIds.length, sub: 'organisations', icon: Building2, color: 'bg-indigo-500', link: '/manager-dashboard' },
    { label: 'Conversations', value: stats.total, sub: `${stats.open} en cours`, icon: MessageSquare, color: 'bg-blue-500', link: '/inbox' },
    { label: 'Résolution IA', value: stats.aiRate + '%', sub: `${stats.aiCount} par IA`, icon: Bot, color: 'bg-purple-500', link: '/inbox' },
    { label: 'Ventes', value: stats.sold, sub: `${stats.conversionRate}% conversion`, icon: TrendingUp, color: 'bg-green-500', link: '/inbox' },
    { label: 'En attente', value: stats.open, sub: `${stats.assigned} assignées`, icon: Clock, color: 'bg-orange-500', link: '/inbox' },
    { label: 'Documents', value: stats.totalDocuments, sub: 'base connaissances', icon: BookOpen, color: 'bg-cyan-500', link: '/knowledge' },
    { label: 'Canaux', value: stats.totalChannels, sub: 'comptes connectés', icon: Link2, color: 'bg-pink-500', link: '/settings' },
  ] : [];

  return (
    <div className="p-6 overflow-y-auto h-full">
      {error && (
        <div className="mb-4 bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2">
          <span className="text-sm flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-white/80 hover:text-white">✕</button>
        </div>
      )}
      <h2 className="text-2xl font-bold mb-2">Tableau de bord Manager</h2>
      <p className="text-sm text-gray-500 mb-6">{stats?.orgName || 'Chargement...'}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map(s => (
          <div key={s.label} onClick={() => navigate(s.link)}
            className="bg-white rounded-xl p-5 shadow-sm border hover:shadow-md cursor-pointer hover:border-indigo-300">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500 font-medium">{s.label}</span>
              <div className={`w-10 h-10 rounded-lg ${s.color} flex items-center justify-center`}><s.icon className="w-5 h-5 text-white" /></div>
            </div>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-gray-400 mt-1">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl p-5 border shadow-sm">
          <h3 className="font-semibold mb-3">Distribution</h3>
          <div className="space-y-3">
            {distribution.map(item => (
              <div key={item.label} className="p-1">
                <div className="flex justify-between text-sm mb-1">
                  <span className="capitalize">{item.label.toLowerCase()}</span>
                  <span>{item.value}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${(item.value / totalDist) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <h3 className="font-semibold mb-3">Mes organisations</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {myOrgs.map(o => (
              <div key={o.id} onClick={() => navigate(`/client/${o.id}`)}
                className="p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-indigo-50">
                <p className="font-medium text-sm">{o.name}</p>
                <p className="text-xs text-gray-400">{o.slug}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
