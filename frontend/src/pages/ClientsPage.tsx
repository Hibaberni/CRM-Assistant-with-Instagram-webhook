import { useState, useEffect, type FormEvent } from 'react';
import { Users, Plus, Pencil, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function ClientsPage() {
  const user = useAuthStore(s => s.user);
  const navigate = useNavigate();
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [managers, setManagers] = useState<any[]>([]);
  const [allOrgs, setAllOrgs] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<any>(null);
  const [formData, setFormData] = useState({ name: '', slug: '', clientId: '' });
  const [viewMode, setViewMode] = useState<'clients' | 'managers'>('clients');

  const load = async () => {
    try {
      const [orgsRes, usersRes] = await Promise.all([
        api.get('/organizations'),
        api.get('/users'),
      ]);

      let orgs = Array.isArray(orgsRes.data) ? orgsRes.data : [];
      let users = Array.isArray(usersRes.data) ? usersRes.data : [];

      // --- FILTRE MANAGER ---
      if (user?.role === 'MANAGER') {
        // Le manager ne voit QUE les organisations qui lui sont assignées
        orgs = orgs.filter((o: any) => o.settings?.assignedManagerId === user.id);

        // Les clients liés à ces organisations uniquement
        const myClientIds = orgs.map((o: any) => o.clientId).filter(Boolean);
        users = users.filter((u: any) => myClientIds.includes(u.id));
      }

      setAllOrgs(orgs);
      setClients(users.filter((u: any) => u.role === 'CLIENT'));
      setManagers(users.filter((u: any) => u.role === 'MANAGER'));
      // Re-synchronise la sélection pour que le panneau détail reflète les changements (création/édition/suppression)
      setSelectedClient((prev: any) => prev ? (users.find((u: any) => u.id === prev.id) ?? prev) : prev);
    } catch (e) {
      console.error('Erreur chargement clients/projets', e);
    }
  };
  useEffect(() => { load(); }, [user]);

  // Projets d'un client (depuis la liste globale allOrgs)
  const clientOrgs = (clientId: string) => allOrgs.filter((o: any) => o.clientId === clientId);

  const assignManager = async (orgId: string, managerId: string) => {
    await api.patch(`/organizations/${orgId}/assign-manager`, { managerId: managerId || null });
    load();
  };

  const handleOpenCreate = (clientId: string) => {
    setEditingOrg(null);
    setFormData({ name: '', slug: '', clientId });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (org: any) => {
    setEditingOrg(org);
    setFormData({ name: org.name, slug: org.slug || '', clientId: org.clientId || '' });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer ce projet ?")) return;
    try {
      await api.delete(`/organizations/${id}`);
      load();
    } catch (e) {
      alert("Erreur lors de la suppression");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      let orgId = editingOrg?.id;

      if (editingOrg) {
        await api.patch(`/organizations/${orgId}`, { name: formData.name, slug: formData.slug });
      } else {
        const res = await api.post('/organizations', { name: formData.name, slug: formData.slug });
        orgId = res.data.id;
      }

      // Associer au client (si nouveau ou changé, y compris détaché)
      if (formData.clientId !== (editingOrg?.clientId || '')) {
        await api.patch(`/organizations/${orgId}/set-client`, { clientId: formData.clientId });
      }

      setIsModalOpen(false);
      load();
    } catch (e) {
      alert("Erreur lors de la sauvegarde du projet");
    }
  };

  // --- VUE MANAGERS : regrouper clients/projets par manager ---
  const managerGroups = managers.map(manager => {
    // 1. Tous les projets assignés à ce manager
    const assignedOrgs = allOrgs.filter(o => o.settings?.assignedManagerId === manager.id);

    // 2. IDs des clients uniques de ces projets
    const clientIds = Array.from(new Set(assignedOrgs.map(o => o.clientId).filter(Boolean)));

    // 3. Clients avec leurs projets gérés par ce manager
    const assignedClients = clientIds.map(clientId => {
      const client = clients.find(c => c.id === clientId);
      const orgsForClient = assignedOrgs.filter(o => o.clientId === clientId);
      return { ...client, orgs: orgsForClient };
    }).filter(c => c.id);

    return { ...manager, assignedClients };
  });

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Users className="w-6 h-6 text-blue-600" />
          {viewMode === 'clients' ? 'Clients & Projets' : 'Supervision Managers'}
        </h2>

        {/* TOGGLE ADMIN SEULEMENT */}
        {user?.role === 'ADMIN' && (
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setViewMode('clients')}
              className={`px-4 py-1 text-sm font-medium rounded-md ${
                viewMode === 'clients' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Vue Clients
            </button>
            <button
              onClick={() => setViewMode('managers')}
              className={`px-4 py-1 text-sm font-medium rounded-md ${
                viewMode === 'managers' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Vue Managers
            </button>
          </div>
        )}
      </div>

      {viewMode === 'clients' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Liste des clients */}
          <div className="lg:col-span-1 space-y-2">
            {clients.map(client => (
              <div key={client.id}
                onClick={() => setSelectedClient(client)}
                className={`p-3 rounded-xl border cursor-pointer transition ${
                  selectedClient?.id === client.id ? 'bg-indigo-50 border-indigo-300' : 'bg-white hover:bg-gray-50'
                }`}>
                <p className="font-medium">{client.name}</p>
                <p className="text-xs text-gray-400">{client.email}</p>
                <p className="text-xs text-indigo-600 mt-1">{clientOrgs(client.id).length} projet(s)</p>
              </div>
            ))}
            {clients.length === 0 && (
              <p className="text-gray-400 text-center py-4">Aucun client</p>
            )}
          </div>

          {/* Détail du client sélectionné */}
          <div className="lg:col-span-2">
            {selectedClient ? (
              <div className="bg-white rounded-xl border shadow-sm p-5">
                {/* En-tête client : bouton "toutes les conversations" */}
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">{selectedClient.name}</h3>
                    <p className="text-sm text-gray-500">{selectedClient.email}</p>
                  </div>
                  <button
                    onClick={() => navigate(`/inbox?clientId=${selectedClient.id}`)}
                    className="text-sm bg-blue-50 text-blue-600 px-3 py-1 rounded hover:bg-blue-100"
                  >
                    Voir TOUTES ses conversations →
                  </button>
                </div>

                {/* Projets */}
                <div className="pl-4 border-l-2 border-gray-200">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="text-sm font-semibold text-gray-600">Projets ({clientOrgs(selectedClient.id).length})</h4>
                    <button
                      onClick={() => handleOpenCreate(selectedClient.id)}
                      className="text-xs flex items-center gap-1 text-green-600 hover:text-green-700 bg-green-50 px-2 py-1 rounded"
                    >
                      <Plus size={14} /> Nouveau projet
                    </button>
                  </div>

                  {clientOrgs(selectedClient.id).map((org: any) => (
                    <div key={org.id} className="bg-gray-50 p-2 rounded mb-2">
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="font-medium">🏢 {org.name}</span>
                          <span className="text-xs text-gray-400 ml-2">/{org.slug}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button onClick={() => handleOpenEdit(org)} className="text-gray-500 hover:text-blue-600" title="Modifier">
                            <Pencil size={16} />
                          </button>
                          <button onClick={() => handleDelete(org.id)} className="text-gray-500 hover:text-red-600" title="Supprimer">
                            <Trash2 size={16} />
                          </button>
                          <button
                            onClick={() => { if (org?.id) navigate(`/inbox?orgId=${encodeURIComponent(org.id)}`); }}
                            className="text-xs text-blue-500 hover:underline border-l pl-3 border-gray-300"
                          >
                            Conversations →
                          </button>
                        </div>
                      </div>
                      {user?.role === 'ADMIN' && (
                        <div className="mt-2 flex items-center gap-2">
                          <select value={org.settings?.assignedManagerId || ''}
                            onChange={e => assignManager(org.id, e.target.value)}
                            className="text-xs border rounded px-2 py-1">
                            <option value="">Assigner manager...</option>
                            {managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                          </select>
                          {org.settings?.assignedManagerId && (
                            <span className="text-xs text-green-600">✅ Supervisé</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  {clientOrgs(selectedClient.id).length === 0 && (
                    <p className="text-gray-400 text-sm text-center py-4">Aucun projet</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl border shadow-sm p-5 flex items-center justify-center h-48 text-gray-400">
                Sélectionnez un client pour voir ses projets
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- VUE MANAGERS (Admin uniquement) --- */}
      {viewMode === 'managers' && (
        <>
          {managerGroups.map((manager: any) => (
            <div key={manager.id} className="mb-8 p-4 bg-white border border-green-200 rounded-lg shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                    <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full uppercase tracking-wider">Manager</span>
                    {manager.name}
                  </h3>
                  <p className="text-sm text-gray-500">{manager.email}</p>
                </div>
                <span className="text-sm font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                  {manager.assignedClients.length} client(s) assigné(s)
                </span>
              </div>

              {manager.assignedClients.length === 0 ? (
                <p className="text-sm text-gray-400 italic pl-4 border-l-2 border-gray-100">
                  Aucun client ou projet assigné à ce manager.
                </p>
              ) : (
                <div className="space-y-6">
                  {manager.assignedClients.map((client: any) => (
                    <div key={client.id} className="pl-4 border-l-2 border-green-200">
                      <div className="mb-2">
                        <span className="font-semibold text-gray-700">👤 {client.name}</span>
                        <span className="text-xs text-gray-500 ml-2">({client.email})</span>
                      </div>

                      <div className="space-y-2 pl-4">
                        {client.orgs.map((org: any) => (
                          <div key={org.id} className="flex justify-between items-center bg-gray-50 p-2 rounded text-sm border border-gray-100">
                            <div>
                              <span className="font-medium">🏢 {org.name}</span>
                              <span className="text-xs text-gray-400 ml-2">/{org.slug}</span>
                            </div>
                            <button
                              onClick={() => navigate(`/inbox?orgId=${encodeURIComponent(org.id)}`)}
                              className="text-blue-500 hover:underline"
                            >
                              Voir conversations →
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">
              {editingOrg ? 'Modifier le projet' : 'Nouveau projet'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom du projet *</label>
                <input
                  required type="text" value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full border rounded px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Slug (optionnel)</label>
                <input
                  type="text" value={formData.slug} placeholder="ex: mon-projet"
                  onChange={e => setFormData({ ...formData, slug: e.target.value })}
                  className="w-full border rounded px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              {user?.role !== 'CLIENT' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Client propriétaire</label>
                  <select
                    value={formData.clientId}
                    onChange={e => setFormData({ ...formData, clientId: e.target.value })}
                    className="w-full border rounded px-3 py-2 outline-none focus:border-blue-500"
                  >
                    <option value="">Sélectionner un client...</option>
                    {clients.map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 mt-6">
                <button type="button" onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded">Annuler</button>
                <button type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Sauvegarder</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
