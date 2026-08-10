import { useState, useEffect } from 'react';
import { Users, UserPlus, Pencil, Trash2, Save, X } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function UsersSettings() {
  const [users, setUsers] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ email: '', password: '', name: '', role: 'AGENT' });
  const [orgs, setOrgs] = useState<any[]>([]);
  const [selectedOrg, setSelectedOrg] = useState('');
  const user = useAuthStore(s => s.user);

  useEffect(() => {
    api.get('/organizations').then(r => setOrgs(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  }, []);

  const load = async () => {
    try {
      const res = await api.get('/users');
      let allUsers = res.data || [];

      // MANAGER : voir seulement les clients de ses organisations assignées
      if (user?.role === 'MANAGER' && user?.id) {
        const orgsRes = await api.get('/organizations');
        const allOrgs = Array.isArray(orgsRes.data) ? orgsRes.data : [];

        // Orgs assignées à ce manager
        const myOrgs = allOrgs.filter((o: any) => o.settings?.assignedManagerId === user.id);
        const myOrgIds = myOrgs.map((o: any) => o.id);
        const myClientIds = myOrgs.filter((o: any) => o.clientId).map((o: any) => o.clientId);

        // Filtrer : users qui sont dans ces orgs OU dont l'ID est dans clientId
        allUsers = allUsers.filter((u: any) =>
          myOrgIds.includes(u.organizationId) || myClientIds.includes(u.id)
        );
      }

      setUsers(allUsers);
    } catch (e) {
      console.error('Erreur chargement utilisateurs', e);
    }
  };
  useEffect(() => { load(); }, []);

  // CREATE
  const create = async () => {
    if (!form.email || !form.password || !form.name || !selectedOrg) return alert('Remplissez tous les champs');
    try {
      await api.post('/auth/register', { ...form, organizationId: selectedOrg });
      setForm({ email: '', password: '', name: '', role: 'AGENT' });
      setShowForm(false);
      load();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  // UPDATE
  const startEdit = (u: any) => {
    setEditingId(u.id);
    setForm({ email: u.email, password: '', name: u.name, role: u.role });
    setSelectedOrg(u.organizationId || '');
  };
  const saveEdit = async () => {
    if (!editingId) return;
    try {
      const data: any = { name: form.name, email: form.email, role: form.role };
      if (form.password) data.password = form.password;
      await api.patch(`/users/${editingId}`, data);
      setEditingId(null);
      setForm({ email: '', password: '', name: '', role: 'AGENT' });
      load();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  // DELETE (suppression souple)
  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Supprimer l'utilisateur ${name} ?`)) return;
    try {
      await api.delete(`/users/${id}`);
      load(); // recharge la liste
    } catch (e: any) {
      alert('Erreur: ' + (e.response?.data?.message || e.message));
    }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2"><Users className="w-6 h-6 text-green-600" /> Utilisateurs ({users.length})</h2>
        <button onClick={() => { setShowForm(true); setEditingId(null); setForm({ email: '', password: '', name: '', role: 'AGENT' }); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm">
          <UserPlus className="w-4 h-4" /> Ajouter
        </button>
      </div>

      {/* Formulaire création */}
      {showForm && !editingId && (
        <div className="bg-white rounded-xl border shadow-sm p-5 mb-6 max-w-lg">
          <h3 className="font-semibold mb-4">Nouvel utilisateur</h3>
          <div className="space-y-3">
            <select value={selectedOrg} onChange={e => setSelectedOrg(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="">-- Organisation --</option>
              {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Nom" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="Email" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.password} onChange={e => setForm({...form, password: e.target.value})} placeholder="Mot de passe" type="password" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="ADMIN">Admin</option>
              <option value="MANAGER">Manager</option>
              <option value="AGENT">Agent</option>
              <option value="CLIENT">Client</option>
            </select>
            <div className="flex gap-2">
              <button onClick={create} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"><Save className="w-4 h-4 inline" /> Créer</button>
              <button onClick={() => setShowForm(false)} className="px-4 py-2 bg-gray-200 rounded-lg text-sm">Annuler</button>
            </div>
          </div>
        </div>
      )}

      {/* Formulaire édition */}
      {editingId && (
        <div className="bg-white rounded-xl border shadow-sm p-5 mb-6 max-w-lg">
          <h3 className="font-semibold mb-4">Modifier l'utilisateur</h3>
          <div className="space-y-3">
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Nom" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="Email" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.password} onChange={e => setForm({...form, password: e.target.value})} placeholder="Nouveau mot de passe (vide = inchangé)" type="password" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="ADMIN">Admin</option>
              <option value="MANAGER">Manager</option>
              <option value="AGENT">Agent</option>
              <option value="CLIENT">Client</option>
            </select>
            <div className="flex gap-2">
              <button onClick={saveEdit} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700"><Save className="w-4 h-4 inline" /> Enregistrer</button>
              <button onClick={() => setEditingId(null)} className="px-4 py-2 bg-gray-200 rounded-lg text-sm"><X className="w-4 h-4 inline" /> Annuler</button>
            </div>
          </div>
        </div>
      )}

      {/* Liste */}
      <div className="space-y-2 max-w-2xl overflow-y-auto max-h-[65vh]">
        {users.map(u => (
          <div key={u.id} className="flex items-center justify-between p-3 bg-white rounded-lg border hover:shadow-sm transition">
            <div>
              <p className="font-medium">{u.name}</p>
              <p className="text-sm text-gray-400">{u.email} • {u.role} {u.organization?.name ? `• ${u.organization.name}` : ''}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-1 rounded-full ${u.role === 'ADMIN' ? 'bg-red-100 text-red-700' : u.role === 'MANAGER' ? 'bg-blue-100 text-blue-700' : u.role === 'CLIENT' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'}`}>
                {u.role}
              </span>
              <button onClick={() => startEdit(u)} className="p-1.5 bg-blue-100 text-blue-600 rounded hover:bg-blue-200"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => handleDelete(u.id, u.name)} title="Supprimer" className="p-1.5 bg-red-100 text-red-600 rounded hover:bg-red-200"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
        {users.length === 0 && <p className="text-gray-400 text-center py-8">Aucun utilisateur</p>}
      </div>
    </div>
  );
}