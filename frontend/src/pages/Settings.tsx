import { useState, useEffect } from 'react';
import { Bot, MessageCircle, Link2, Save, Building2 } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function Settings() {
  const user = useAuthStore(s => s.user);
  const orgId = user?.organizationId || localStorage.getItem('orgId') || '';
  const [aiLevel, setAiLevel] = useState(1);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [channels, setChannels] = useState<any[]>([]);
  const [newAccountId, setNewAccountId] = useState('');
  const [newToken, setNewToken] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    api.get(`/organizations/${orgId}`).then(r => {
      setOrgName(r.data.name || '');
      setOrgSlug(r.data.slug || '');
      if (r.data.settings?.aiLevel) setAiLevel(r.data.settings.aiLevel);
    }).catch(() => {});
    api.get(`/channels?organizationId=${orgId}`).then(r => setChannels(r.data || [])).catch(() => {});
  }, [orgId]);

  const save = async () => {
    try {
      await api.patch(`/organizations/${orgId}`, { name: orgName, slug: orgSlug, settings: { aiLevel } });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Erreur');
    }
  };

  const addChannel = async () => {
    if (!newAccountId) return alert('ID compte requis');
    try {
      const res = await api.post('/channels', { platform: 'INSTAGRAM', accountId: newAccountId, token: newToken || undefined, organizationId: orgId });
      setChannels(prev => [...prev, res.data]);
      setNewAccountId('');
      setNewToken('');
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const deleteChannel = async (id: string) => {
    try { await api.delete(`/channels/${id}`); setChannels(prev => prev.filter(c => c.id !== id)); }
    catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      {error && (
        <div className="mb-4 bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2">
          <span className="text-sm flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-white/80 hover:text-white">✕</button>
        </div>
      )}
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Paramètres</h2>
      <div className="space-y-6 max-w-2xl">

        {/* Organisation */}
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <div className="flex items-center gap-3 mb-4"><Building2 className="w-6 h-6 text-blue-600" /><h3 className="font-semibold">Organisation</h3></div>
          <div className="space-y-3">
            <input value={orgName} onChange={e => setOrgName(e.target.value)} placeholder="Nom" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={orgSlug} onChange={e => setOrgSlug(e.target.value)} placeholder="Slug" className="w-full px-3 py-2 border rounded-lg text-sm" />
          </div>
        </div>

        {/* Assistant IA */}
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <div className="flex items-center gap-3 mb-4"><Bot className="w-6 h-6 text-purple-600" /><h3 className="font-semibold">Assistant IA</h3></div>
          <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg">
            <div>
              <p className="font-medium">🤖 IA automatique</p>
              <p className="text-sm text-gray-500">L'IA répond aux clients avec les documents de la base de connaissances</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={aiLevel === 1} onChange={e => setAiLevel(e.target.checked ? 1 : 4)} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-purple-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
            </label>
          </div>
          <p className="text-xs text-gray-400 mt-2">💡 Pour désactiver l'IA, utilisez aussi le bouton "Désactiver IA" dans l'Inbox</p>
        </div>

        {/* Canaux Instagram */}
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <div className="flex items-center gap-3 mb-4"><Link2 className="w-6 h-6 text-pink-600" /><h3 className="font-semibold">Canaux Instagram</h3></div>
          {channels.map(ch => (
            <div key={ch.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg mb-2">
              <div className="flex items-center gap-3">
                <MessageCircle className="w-5 h-5 text-pink-500" />
                <div><p className="text-sm font-medium">{ch.accountId}</p><p className="text-xs text-gray-400">{ch.platform} • {ch.active ? '✅ Actif' : '❌ Inactif'}</p></div>
              </div>
              <button onClick={() => deleteChannel(ch.id)} className="text-red-500 hover:text-red-700 text-sm">🗑️</button>
            </div>
          ))}
          <div className="border-t pt-3 mt-3 space-y-2">
            <p className="text-sm font-medium">Ajouter un compte Instagram</p>
            <input value={newAccountId} onChange={e => setNewAccountId(e.target.value)} placeholder="ID compte Instagram" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={newToken} onChange={e => setNewToken(e.target.value)} placeholder="Access Token (optionnel)" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <button onClick={addChannel} className="px-4 py-2 bg-pink-600 text-white rounded-lg text-sm hover:bg-pink-700">Connecter</button>
          </div>
        </div>

        {/* Bouton sauvegarder */}
        <button onClick={save} className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 flex items-center gap-2">
          <Save className="w-4 h-4" /> Sauvegarder
        </button>
        {saved && <span className="text-green-600 ml-3">✅ Sauvegardé</span>}
      </div>
    </div>
  );
}
