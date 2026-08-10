import { useState, useEffect } from 'react';
import { MessageSquare, Bot, Clock, CheckCircle, Activity, BarChart3, User, Calendar } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function ClientDashboardStats() {
  const user = useAuthStore(s => s.user);
  const orgId = user?.organizationId || '';
  const [stats, setStats] = useState<any>(null);
  const [subClients, setSubClients] = useState<any[]>([]);
  const [editingSub, setEditingSub] = useState<any>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [recentMsgs, setRecentMsgs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) return;
    Promise.all([
      api.get(`/dashboard/stats?orgId=${orgId}`),
      api.get(`/conversations?orgId=${orgId}&limit=5`),
    ]).then(([s, c]) => {
      setStats(s.data);
      // Charger les messages des 5 dernières conversations
      const convs = c.data?.data || [];
      Promise.all(convs.map((conv: any) => api.get(`/messages/${conv.id}`)))
        .then(msgsResults => {
          const all = msgsResults.flatMap(r => r.data || []);
          setRecentMsgs(all.slice(-10).reverse());
        });
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [orgId]);

  // READ : Charger les sous-clients
  const loadSubClients = async () => {
    if (!orgId) return;
    const r = await api.get(`/users?organizationId=${orgId}`);
    setSubClients((r.data || []).filter((u: any) => u.role === 'CLIENT' && u.id !== user?.id));
  };
  useEffect(() => { loadSubClients(); }, [orgId, user]);

  // CREATE : Ajouter un sous-client
  const addSubClient = async () => {
    const email = prompt('Email :'); if (!email) return;
    const password = prompt('Mot de passe :'); if (!password) return;
    const name = prompt('Nom :'); if (!name) return;
    try {
      await api.post('/auth/register', { email, password, name, role: 'CLIENT', organizationId: orgId });
      alert('✅ Sous-client créé !');
      loadSubClients();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  // UPDATE : Modifier un sous-client
  const startEdit = (sc: any) => {
    setEditingSub(sc.id);
    setEditName(sc.name);
    setEditEmail(sc.email);
  };
  const saveEdit = async (id: string) => {
    try {
      await api.patch(`/users/${id}`, { name: editName, email: editEmail });
      setEditingSub(null);
      loadSubClients();
      alert('✅ Sous-client modifié !');
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  // DELETE : Supprimer un sous-client
  const deleteSubClient = async (id: string) => {
    if (!confirm('Supprimer ce sous-client ?')) return;
    if (id === user?.id) return alert('Vous ne pouvez pas vous supprimer');
    try {
      await api.patch(`/users/${id}/deactivate`, {});
      loadSubClients();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  if (loading) return <div className="p-6 text-center text-gray-400">Chargement...</div>;

  const cards = stats ? [
    { label: 'Mes conversations', value: stats.total, icon: MessageSquare, color: 'bg-blue-500', detail: `${stats.open} en cours` },
    { label: 'Réponses IA', value: stats.aiCount, icon: Bot, color: 'bg-purple-500', detail: `${stats.aiRate}% de mes conversations` },
    { label: 'Conversations terminées', value: stats.closed, icon: CheckCircle, color: 'bg-green-500', detail: `${stats.sold} conclues` },
    { label: 'Temps moyen', value: '~2min', icon: Clock, color: 'bg-orange-500', detail: 'Délai de réponse' },
  ] : [];

  const statusColors: Record<string, string> = {
    NEW: 'bg-blue-100 text-blue-800', AI_IN_PROGRESS: 'bg-purple-100 text-purple-800',
    SOLD: 'bg-green-100 text-green-800', CLOSED: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center">
          <User className="w-6 h-6 text-indigo-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Mon espace client</h2>
          <p className="text-sm text-gray-500">{user?.email}</p>
        </div>
        {/* Le bouton est déplacé dans la section sous-clients */}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map(c => (
          <div key={c.label} className="bg-white rounded-xl p-5 shadow-sm border hover:shadow-md transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500 font-medium">{c.label}</span>
              <div className={`w-10 h-10 rounded-lg ${c.color} flex items-center justify-center`}>
                <c.icon className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-800">{c.value}</p>
            <p className="text-xs text-gray-400 mt-1">{c.detail}</p>
          </div>
        ))}
      </div>

      {/* Sous-clients - CRUD */}
      <div className="bg-white rounded-xl p-5 border shadow-sm mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2"><User className="w-5 h-5 text-indigo-600" /> Mes sous-clients ({subClients.length})</h3>
          <button onClick={addSubClient} className="px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs hover:bg-indigo-700">
            + Ajouter
          </button>
        </div>
        <div className="space-y-2">
          {subClients.map(sc => (
            <div key={sc.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
              {editingSub === sc.id ? (
                // Mode édition
                <div className="flex-1 flex gap-2 items-center">
                  <input value={editName} onChange={e => setEditName(e.target.value)} className="flex-1 px-2 py-1 border rounded text-sm" />
                  <input value={editEmail} onChange={e => setEditEmail(e.target.value)} className="flex-1 px-2 py-1 border rounded text-sm" />
                  <button onClick={() => saveEdit(sc.id)} className="px-2 py-1 bg-green-600 text-white rounded text-xs">💾</button>
                  <button onClick={() => setEditingSub(null)} className="px-2 py-1 bg-gray-400 text-white rounded text-xs">✕</button>
                </div>
              ) : (
                // Mode affichage
                <>
                  <div>
                    <p className="text-sm font-medium">{sc.name}</p>
                    <p className="text-xs text-gray-400">{sc.email}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => startEdit(sc)} className="px-2 py-1 text-xs bg-blue-100 text-blue-600 rounded hover:bg-blue-200">✏️</button>
                    <button onClick={() => deleteSubClient(sc.id)} className="px-2 py-1 text-xs bg-red-100 text-red-600 rounded hover:bg-red-200">🗑️</button>
                  </div>
                </>
              )}
            </div>
          ))}
          {subClients.length === 0 && <p className="text-gray-400 text-sm text-center py-4">Aucun sous-client. Cliquez sur + Ajouter</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activité récente */}
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <h3 className="font-semibold mb-4 flex items-center gap-2"><Activity className="w-5 h-5 text-indigo-600" /> Derniers messages</h3>
          <div className="space-y-3">
            {recentMsgs.map((msg, i) => (
              <div key={msg.id || i} className="flex items-start gap-3 p-2 bg-gray-50 rounded-lg">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${msg.role === 'USER' ? 'bg-indigo-100 text-indigo-600' : msg.type === 'AI' ? 'bg-purple-100 text-purple-600' : 'bg-gray-200 text-gray-600'}`}>
                  {msg.role === 'USER' ? 'U' : msg.type === 'AI' ? '🤖' : 'A'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{msg.role === 'USER' ? 'Moi' : msg.type === 'AI' ? 'Assistant IA' : 'Agent'}</p>
                  <p className="text-xs text-gray-500 truncate">{msg.content}</p>
                  <p className="text-xs text-gray-300 mt-1">{new Date(msg.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))}
            {recentMsgs.length === 0 && <p className="text-gray-400 text-center py-4 text-sm">Aucun message récent</p>}
          </div>
        </div>

        {/* Résumé */}
        <div className="bg-white rounded-xl p-5 border shadow-sm">
          <h3 className="font-semibold mb-4 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-green-600" /> Résumé de mon activité</h3>
          {stats && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                <span className="text-sm">Conversations totales</span>
                <span className="font-bold text-lg">{stats.total}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                <span className="text-sm">Gérées par l'IA</span>
                <span className="font-bold text-lg">{stats.aiCount}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <span className="text-sm">En attente</span>
                <span className="font-bold text-lg">{stats.open}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                <span className="text-sm">Conclues</span>
                <span className="font-bold text-lg">{stats.sold}</span>
              </div>
              <div className="mt-4 p-3 bg-indigo-50 rounded-lg text-center">
                <p className="text-2xl font-bold text-indigo-600">{stats.total > 0 ? Math.round((stats.sold / stats.total) * 100) : 0}%</p>
                <p className="text-xs text-indigo-400">de satisfaction</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
