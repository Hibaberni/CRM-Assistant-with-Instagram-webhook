import { useState, useEffect } from 'react';
import { Building2, Plus, Pencil, Trash2, Save, X } from 'lucide-react';
import api from '../lib/api';

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', clientId: '' });
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [orgOwners, setOrgOwners] = useState<Record<string, any>>({});
  const [managers, setManagers] = useState<any[]>([]);

  const load = async () => {
    const res = await api.get('/organizations');
    const orgsData = Array.isArray(res.data) ? res.data : [];
    setOrgs(orgsData);

    // Charger les utilisateurs pour connaître le type de chaque org
    try {
      const usersRes = await api.get('/users');
      const users = usersRes.data || [];
      const owners: Record<string, any> = {};
      orgsData.forEach((org: any) => {
        const orgUsers = users.filter((u: any) => u.organizationId === org.id);
        if (orgUsers.length > 0) {
          owners[org.id] = {
            name: orgUsers[0].name,
            role: orgUsers[0].role,
            email: orgUsers[0].email,
          };
        }
      });
      setOrgOwners(owners);

      // Managers pour le select d'assignation
      setManagers(users.filter((u: any) => u.role === 'MANAGER'));

      // Clients pour le select client propriétaire
      const clientsList = users.filter((u: any) => u.role === 'CLIENT');
      setClients(clientsList);
      const map: Record<string, string> = {};
      clientsList.forEach((c: any) => { map[c.id] = c.name; });
      setClientNames(map);
    } catch (e) {}
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name || !form.slug) return alert('Nom et slug requis');
    try {
      const res = await api.post('/organizations', { name: form.name, slug: form.slug });
      if (form.clientId) await api.patch(`/organizations/${res.data.id}/set-client`, { clientId: form.clientId });
      setForm({ name: '', slug: '', clientId: '' });
      setShowForm(false);
      load();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const startEdit = (org: any) => {
    setEditingId(org.id);
    setShowForm(true);
    setForm({ name: org.name, slug: org.slug, clientId: org.clientId || '' });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    try {
      await api.patch(`/organizations/${editingId}`, { name: form.name, slug: form.slug });
      await api.patch(`/organizations/${editingId}/set-client`, { clientId: form.clientId || null });
      setEditingId(null);
      setForm({ name: '', slug: '', clientId: '' });
      load();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const assignManager = async (orgId: string, managerId: string) => {
    try {
      await api.patch(`/organizations/${orgId}/assign-manager`, { managerId: managerId || null });
      load();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const deleteOrg = async (id: string) => {
    if (!confirm('Supprimer cette organisation ?')) return;
    try { await api.delete(`/organizations/${id}`); load(); }
    catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2"><Building2 className="w-6 h-6 text-blue-600" /> Organisations</h2>
        <button onClick={() => { setShowForm(true); setEditingId(null); setForm({ name: '', slug: '', clientId: '' }); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm">
          <Plus className="w-4 h-4" /> Nouvelle
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl border shadow-sm p-5 mb-6 max-w-lg">
          <h3 className="font-semibold mb-4">{editingId ? 'Modifier' : 'Nouvelle'} organisation</h3>
          <div className="space-y-3">
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Nom" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.slug} onChange={e => setForm({...form, slug: e.target.value})} placeholder="Slug (identifiant unique)" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <select value={form.clientId} onChange={e => setForm({...form, clientId: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="">Aucun client propriétaire</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
            </select>
            <div className="flex gap-2">
              <button onClick={editingId ? saveEdit : create} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700">
                {editingId ? 'Sauvegarder' : 'Créer'}
              </button>
              <button onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 bg-gray-100 rounded-lg text-sm hover:bg-gray-200">Annuler</button>
            </div>
          </div>
        </div>
      )}

      {/* Liste des organisations */}
      <div className="space-y-2">
        {orgs.map(org => (
          <div key={org.id} className="flex items-center justify-between p-4 bg-white rounded-xl border shadow-sm hover:shadow-md transition">
            <div className="flex items-center gap-3">
              <Building2 className="w-8 h-8 text-blue-500 bg-blue-50 p-1.5 rounded-lg" />
              <div>
                <p className="font-medium">{org.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-gray-400">/{org.slug}</span>

                  {/* Badge client propriétaire si défini */}
                  {org.clientId && clientNames[org.clientId] && (
                    <span className="text-xs px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full">
                      👤 Client: {clientNames[org.clientId]}
                    </span>
                  )}

                  {/* Badge type de compte propriétaire */}
                  {!org.clientId && orgOwners[org.id] && (
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      orgOwners[org.id].role === 'ADMIN' ? 'bg-purple-100 text-purple-700' :
                      orgOwners[org.id].role === 'MANAGER' ? 'bg-green-100 text-green-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {orgOwners[org.id].role === 'ADMIN' ? '🟦 Admin' :
                       orgOwners[org.id].role === 'MANAGER' ? '🟩 Manager' :
                       '👤 ' + orgOwners[org.id].role}
                      : {orgOwners[org.id].name}
                    </span>
                  )}

                  {!org.clientId && !orgOwners[org.id] && (
                    <span className="text-xs text-gray-400">(libre)</span>
                  )}
                </div>

                {/* Assignation manager – SEULEMENT pour les organisations clients */}
                {(org.clientId || orgOwners[org.id]?.role === 'CLIENT') && (
                  <div className="mt-2 flex items-center gap-2">
                    <select
                      value={org.settings?.assignedManagerId || ''}
                      onChange={e => assignManager(org.id, e.target.value)}
                      className="text-xs border rounded-lg px-2 py-1 outline-none bg-white"
                    >
                      <option value="">Assigner un manager...</option>
                      {managers.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    {org.settings?.assignedManagerId && (
                      <span className="text-xs text-green-600">✅ Supervisé</span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => startEdit(org)} className="p-2 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => deleteOrg(org.id)} className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
        {orgs.length === 0 && <p className="text-gray-400 text-center py-8">Aucune organisation</p>}
      </div>
    </div>
  );
}
