import { useState, useEffect } from 'react';
import { MessageCircle, Plus, Trash2 } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function InstagramSettings() {
  const user = useAuthStore(s => s.user);
  const ORG_ID = user?.organizationId || localStorage.getItem('orgId') || '';
  const [channels, setChannels] = useState<any[]>([]);
  const [newAccountId, setNewAccountId] = useState('');
  const [newToken, setNewToken] = useState('');

  const load = () => api.get(`/channels?organizationId=${ORG_ID}`).then(r => setChannels(r.data || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!newAccountId) return;
    await api.post('/channels', { platform: 'INSTAGRAM', accountId: newAccountId, token: newToken || undefined, organizationId: ORG_ID });
    setNewAccountId(''); setNewToken(''); load();
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><MessageCircle className="w-6 h-6 text-pink-600" /> Instagram</h2>
      <div className="max-w-2xl space-y-3">
        {channels.map(ch => (
          <div key={ch.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div><p className="font-medium">{ch.accountId}</p><p className="text-sm text-gray-400">{ch.active ? '✅ Actif' : '❌ Inactif'}</p></div>
            <button onClick={async () => { await api.delete(`/channels/${ch.id}`); load(); }} className="text-red-500"><Trash2 className="w-5 h-5" /></button>
          </div>
        ))}
        <div className="flex gap-2 mt-4">
          <input value={newAccountId} onChange={e => setNewAccountId(e.target.value)} placeholder="ID compte Instagram" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
          <input value={newToken} onChange={e => setNewToken(e.target.value)} placeholder="Token (optionnel)" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
          <button onClick={add} className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-2 rounded-lg flex items-center gap-1"><Plus className="w-4 h-4" /> Connecter</button>
        </div>
      </div>
    </div>
  );
}
