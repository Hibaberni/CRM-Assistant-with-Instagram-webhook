import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, MessagesSquare, Filter, UserCog, Building2 } from 'lucide-react';
import api from '../lib/api';

interface Manager { id: string; name: string; }
interface Org {
  id: string;
  name: string;
  manager: Manager | null;
  client: { id: string; name: string } | null;
}
interface AdminConversation {
  id: string;
  customerName: string | null;
  platform: string;
  status: string;
  organizationId: string;
  organization: Org | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
}

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

const STATUS_STYLES: Record<string, string> = {
  NEW: 'bg-blue-100 text-blue-700',
  ASSIGNED: 'bg-green-100 text-green-700',
  SOLD: 'bg-purple-100 text-purple-700',
  CLOSED: 'bg-gray-200 text-gray-700',
  PENDING: 'bg-yellow-100 text-yellow-700',
};

const PLATFORM_LABELS: Record<string, string> = {
  INSTAGRAM: 'Instagram',
  WEB: 'Web',
  MANUAL: 'Manuel',
};

export default function AdminConversations() {
  const [conversations, setConversations] = useState<AdminConversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usersList, setUsersList] = useState<UserOption[]>([]);

  const [filterOrg, setFilterOrg] = useState('');
  const [filterManager, setFilterManager] = useState('');
  const [filterPlatform, setFilterPlatform] = useState('');

  // Modal Affectation Manager
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState<Org | null>(null);
  const [newManagerId, setNewManagerId] = useState('');
  const [assignSuccess, setAssignSuccess] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  // Modal Affectation Client
  const [showClientModal, setShowClientModal] = useState(false);
  const [newClientId, setNewClientId] = useState('');
  const [clientSuccess, setClientSuccess] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const loadConversations = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/conversations/admin/all');
      setConversations(res.data || []);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsersList(res.data || []);
    } catch {
      // Silencieux : les dropdowns d'affectation seront simplement vides
    }
  };

  useEffect(() => { loadConversations(); loadUsers(); }, []);

  // Fermer les modals avec la touche Échap
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAssignModal(false);
        setShowClientModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const organizations = useMemo(() => {
    const map = new Map<string, Org>();
    conversations.forEach(c => { if (c.organization) map.set(c.organization.id, c.organization); });
    return [...map.values()];
  }, [conversations]);

  const managers = useMemo(() => {
    const map = new Map<string, Manager>();
    organizations.forEach(o => { if (o.manager) map.set(o.manager.id, o.manager); });
    return [...map.values()];
  }, [organizations]);

  // Utilisateurs pour les modals d'affectation (MANAGER/ADMIN → managers, CLIENT → clients)
  const managerOptions = useMemo(
    () => usersList.filter(u => u.role === 'MANAGER' || u.role === 'ADMIN'),
    [usersList],
  );
  const clientOptions = useMemo(
    () => usersList.filter(u => u.role === 'CLIENT'),
    [usersList],
  );

  const filtered = useMemo(() => conversations.filter(c => {
    if (filterOrg && c.organizationId !== filterOrg) return false;
    if (filterManager && c.organization?.manager?.id !== filterManager) return false;
    if (filterPlatform && c.platform !== filterPlatform) return false;
    return true;
  }), [conversations, filterOrg, filterManager, filterPlatform]);

  const stats = useMemo(() => ({
    total: conversations.length,
    fresh: conversations.filter(c => c.status === 'NEW').length,
    assigned: conversations.filter(c => c.status === 'ASSIGNED').length,
    resolved: conversations.filter(c => c.status === 'SOLD' || c.status === 'CLOSED').length,
  }), [conversations]);

  const selectClass = "px-4 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

  // ===== MODALS D'AFFECTATION =====
  const openAssignManager = (org: Org) => {
    setSelectedOrg(org);
    setNewManagerId('');
    setAssignSuccess(false);
    setAssignError(null);
    setShowAssignModal(true);
  };

  const openAssignClient = (org: Org) => {
    setSelectedOrg(org);
    setNewClientId('');
    setClientSuccess(false);
    setClientError(null);
    setShowClientModal(true);
  };

  const assignManager = async () => {
    if (!selectedOrg || !newManagerId) return;
    try {
      await api.patch(`/organizations/${selectedOrg.id}/assign-manager`, {
        managerId: newManagerId,
      });
      setAssignSuccess(true);
      setAssignError(null);
      await loadConversations();
      setTimeout(() => { setShowAssignModal(false); }, 1500);
    } catch (e: any) {
      setAssignError(e?.response?.data?.message || e.message);
      setAssignSuccess(false);
    }
  };

  const assignClient = async () => {
    if (!selectedOrg || !newClientId) return;
    try {
      await api.patch(`/organizations/${selectedOrg.id}/set-client`, {
        clientId: newClientId,
      });
      setClientSuccess(true);
      setClientError(null);
      await loadConversations();
      setTimeout(() => { setShowClientModal(false); }, 1500);
    } catch (e: any) {
      setClientError(e?.response?.data?.message || e.message);
      setClientSuccess(false);
    }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <MessagesSquare className="w-6 h-6 text-indigo-600" /> Toutes les conversations
        </h2>
        <button
          onClick={loadConversations}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Chargement...' : 'Charger'}
        </button>
      </div>

      {/* Erreur */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center justify-between">
          <span>❌ {error}</span>
          <button onClick={loadConversations} className="text-sm font-medium underline hover:no-underline">Réessayer</button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border shadow-sm p-5 text-center">
          <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
          <p className="text-sm text-gray-500 mt-1">Conversations totales</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-5 text-center">
          <p className="text-3xl font-bold text-blue-600">{stats.fresh}</p>
          <p className="text-sm text-gray-500 mt-1">Nouvelles</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-5 text-center">
          <p className="text-3xl font-bold text-green-600">{stats.assigned}</p>
          <p className="text-sm text-gray-500 mt-1">Assignées</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-5 text-center">
          <p className="text-3xl font-bold text-purple-600">{stats.resolved}</p>
          <p className="text-sm text-gray-500 mt-1">Résolues</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Filter className="w-4 h-4 text-gray-400" />
        <select value={filterOrg} onChange={e => setFilterOrg(e.target.value)} className={selectClass}>
          <option value="">Toutes les organisations</option>
          {organizations.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <select value={filterManager} onChange={e => setFilterManager(e.target.value)} className={selectClass}>
          <option value="">Tous les managers</option>
          {managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)} className={selectClass}>
          <option value="">Toutes les plateformes</option>
          <option value="INSTAGRAM">Instagram</option>
          <option value="WEB">Web</option>
          <option value="MANUAL">Manuel</option>
        </select>
        {(filterOrg || filterManager || filterPlatform) && (
          <button
            onClick={() => { setFilterOrg(''); setFilterManager(''); setFilterPlatform(''); }}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {/* Tableau */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4" />
          Chargement des conversations...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          Aucune conversation trouvée.
        </div>
      ) : (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left p-3">Client</th>
                  <th className="text-left p-3">Organisation</th>
                  <th className="text-left p-3">Manager</th>
                  <th className="text-left p-3">Plateforme</th>
                  <th className="text-left p-3">Statut</th>
                  <th className="text-left p-3">Dernier message</th>
                  <th className="text-left p-3">Dernière activité</th>
                  <th className="text-left p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((conv, i) => {
                  const org = conv.organization;
                  return (
                    <tr key={conv.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="p-3 font-medium">{conv.customerName || '—'}</td>
                      <td className="p-3">{conv.organization?.name || '—'}</td>
                      <td className="p-3">
                        {conv.organization?.manager
                          ? <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-xs flex items-center justify-center font-semibold">{conv.organization.manager.name.charAt(0)}</span>{conv.organization.manager.name}</span>
                          : <span className="text-gray-400">Non assigné</span>}
                      </td>
                      <td className="p-3">{PLATFORM_LABELS[conv.platform] || conv.platform}</td>
                      <td className="p-3">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[conv.status] || 'bg-gray-100 text-gray-700'}`}>
                          {conv.status}
                        </span>
                      </td>
                      <td className="p-3 text-gray-600 max-w-xs truncate">
                        {conv.lastMessage ? `${conv.lastMessage.slice(0, 60)}${conv.lastMessage.length > 60 ? '...' : ''}` : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="p-3 text-gray-500 whitespace-nowrap">
                        {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex gap-2">
                          <button
                            onClick={() => org && openAssignManager(org)}
                            disabled={!org}
                            title="Affecter un manager"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <UserCog className="w-3.5 h-3.5" /> Manager
                          </button>
                          <button
                            onClick={() => org && openAssignClient(org)}
                            disabled={!org}
                            title="Affecter un client"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <Building2 className="w-3.5 h-3.5" /> Client
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== MODAL AFFECTATION MANAGER ===== */}
      {showAssignModal && selectedOrg && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={e => { if (e.target === e.currentTarget) setShowAssignModal(false); }}
        >
          <div role="dialog" aria-modal="true" aria-label="Affecter un manager" className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-[460px]">
            <h3 className="text-lg font-bold text-gray-900">👤 Affecter un Manager</h3>
            <p className="text-sm text-gray-500 mt-1">
              Organisation : <strong className="text-gray-800">{selectedOrg.name}</strong>
            </p>

            <div className="mt-5">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Manager actuel :</label>
              {selectedOrg.manager ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-gray-800">
                  <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-xs flex items-center justify-center font-semibold">{selectedOrg.manager.name.charAt(0)}</span>
                  {selectedOrg.manager.name}
                </span>
              ) : (
                <span className="text-sm text-gray-400">Aucun</span>
              )}
            </div>

            <div className="mt-4">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Nouveau manager :</label>
              <select
                value={newManagerId}
                onChange={e => setNewManagerId(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">— Choisir un manager —</option>
                {managerOptions.map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setShowAssignModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 transition">
                Annuler
              </button>
              <button
                onClick={assignManager}
                disabled={!newManagerId || assignSuccess}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                ✅ Affecter
              </button>
            </div>

            {assignSuccess && (
              <div className="mt-3 text-sm font-semibold text-green-600">✅ Manager affecté avec succès !</div>
            )}
            {assignError && (
              <div className="mt-3 text-sm text-red-600">❌ {assignError}</div>
            )}
          </div>
        </div>
      )}

      {/* ===== MODAL AFFECTATION CLIENT ===== */}
      {showClientModal && selectedOrg && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={e => { if (e.target === e.currentTarget) setShowClientModal(false); }}
        >
          <div role="dialog" aria-modal="true" aria-label="Affecter à un client" className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-[460px]">
            <h3 className="text-lg font-bold text-gray-900">🏢 Affecter à un Client</h3>
            <p className="text-sm text-gray-500 mt-1">
              Organisation : <strong className="text-gray-800">{selectedOrg.name}</strong>
            </p>

            <div className="mt-5">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Client actuel :</label>
              {selectedOrg.client ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-gray-800">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-semibold">{selectedOrg.client.name.charAt(0)}</span>
                  {selectedOrg.client.name}
                </span>
              ) : (
                <span className="text-sm text-gray-400">Aucun</span>
              )}
            </div>

            <div className="mt-4">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Nouveau client :</label>
              <select
                value={newClientId}
                onChange={e => setNewClientId(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">— Choisir un client —</option>
                {clientOptions.map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setShowClientModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 transition">
                Annuler
              </button>
              <button
                onClick={assignClient}
                disabled={!newClientId || clientSuccess}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                ✅ Affecter
              </button>
            </div>

            {clientSuccess && (
              <div className="mt-3 text-sm font-semibold text-green-600">✅ Client affecté avec succès !</div>
            )}
            {clientError && (
              <div className="mt-3 text-sm text-red-600">❌ {clientError}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
