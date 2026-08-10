import { useState, useEffect } from 'react';
import { UserPlus, Users } from 'lucide-react';
import api from '../lib/api';

export default function ClientManagement() {
  const [clients, setClients] = useState<any[]>([]);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [editingClient, setEditingClient] = useState<any>(null);
  const [form, setForm] = useState({ email: '', password: '', name: '' });

  useEffect(() => {
    api.get('/organizations').then(r => setOrgs(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  }, []);

  const loadClients = () => {
    api.get('/users').then(r => {
      const all = r.data || [];
      setClients(all.filter((u: any) => u.role === 'CLIENT'));
    }).catch(() => {});
  };
  useEffect(() => { loadClients(); }, []);

  const createClient = async () => {
    if (!form.email || !form.password || !form.name || !selectedOrgId) return alert('Remplissez tous les champs');
    try {
      await api.post('/auth/register', { ...form, role: 'CLIENT', organizationId: selectedOrgId });
      setForm({ email: '', password: '', name: '' });
      loadClients();
      alert('✅ Client créé');
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const deleteClient = async (id: string) => {
    if (!confirm('Supprimer ce client ?')) return;
    try { await api.patch(`/users/${id}/deactivate`, {}); loadClients(); }
    catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const startEdit = (c: any) => { setEditingClient(c.id); setForm({ email: c.email, password: '', name: c.name }); };
  const saveEdit = async () => {
    try {
      const data: any = { name: form.name, email: form.email };
      if (form.password) data.password = form.password;
      await api.patch(`/users/${editingClient}`, data);
      setEditingClient(null);
      setForm({ email: '', password: '', name: '' });
      loadClients();
      alert('✅ Client modifié');
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><Users className="w-6 h-6 text-indigo-600" /> Gestion des clients</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <h3 className="font-semibold mb-4 flex items-center gap-2"><UserPlus className="w-5 h-5 text-green-600" /> {editingClient ? 'Modifier' : 'Nouveau'} client</h3>
          <div className="space-y-3">
            <select value={selectedOrgId} onChange={e => setSelectedOrgId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="">-- Organisation --</option>
              {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nom" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="Email" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={editingClient ? 'Nouveau mot de passe (vide = inchangé)' : 'Mot de passe'} type="password" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <button onClick={editingClient ? saveEdit : createClient} className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm hover:bg-indigo-700">
              {editingClient ? '💾 Enregistrer' : '➕ Créer le client'}
            </button>
            {editingClient && <button onClick={() => { setEditingClient(null); setForm({ email: '', password: '', name: '' }); }} className="w-full bg-gray-200 text-gray-700 py-2 rounded-lg text-sm">Annuler</button>}
          </div>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-5">
          <h3 className="font-semibold mb-4">Clients ({clients.length})</h3>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {clients.map(c => (
              <div key={c.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="text-xs text-gray-400">{c.email} • {c.organization?.name || '-'}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(c)} className="px-2 py-1 text-xs bg-blue-100 text-blue-600 rounded">✏️</button>
                  <button onClick={() => deleteClient(c.id)} className="px-2 py-1 text-xs bg-red-100 text-red-600 rounded">🗑️</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
