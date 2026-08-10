import { useState, useEffect } from 'react';
import { DollarSign, BarChart3, CheckCircle, AlertTriangle, Save } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { getUserRole } from '../lib/useRole';

export default function BillingAdmin() {
  const [plans, setPlans] = useState<any[]>([]);
  const [allUsage, setAllUsage] = useState<any[]>([]);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [form, setForm] = useState({ name: '', price: 0, wordQuota: 0, overagePricePerWord: 0 });
  const [allOrgs, setAllOrgs] = useState<any[]>([]);
  const [clientList, setClientList] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientProjects, setClientProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [orgBillingDetail, setOrgBillingDetail] = useState<any>(null);
  const [orgHistory, setOrgHistory] = useState<any[]>([]);

  const user = useAuthStore(s => s.user);
  const role = getUserRole();

  useEffect(() => {
    api.get('/billing/plans').then(r => setPlans(r.data || [])).catch(() => {});
    // Charger clients + organisations pour le filtre
    Promise.all([
      api.get('/users'),
      api.get('/organizations'),
    ]).then(([usersRes, orgsRes]) => {
      setClientList((usersRes.data || []).filter((u: any) => u.role === 'CLIENT'));
      setAllOrgs(Array.isArray(orgsRes.data) ? orgsRes.data : []);
    }).catch(() => {});

    const loadUsage = async () => {
      let data;
      if (role === 'MANAGER' && user?.id) {
        // Manager : seulement ses organisations assignées
        const orgsRes = await api.get('/organizations');
        const allOrgs = Array.isArray(orgsRes.data) ? orgsRes.data : [];
        const myOrgIds = allOrgs
          .filter((o: any) => o.settings?.assignedManagerId === user.id)
          .map((o: any) => o.id);
        const results = await Promise.all(myOrgIds.map((id: string) => api.get(`/billing/usage/${id}`)));
        data = results.map((r, i) => ({ orgId: myOrgIds[i], orgName: allOrgs.find(o => o.id === myOrgIds[i])?.name, ...r.data }));
      } else {
        // Admin : toutes les organisations
        const res = await api.get('/billing/all-usage');
        data = res.data || [];
      }
      setAllUsage(data.sort((a: any, b: any) => b.wordsUsed - a.wordsUsed));
    };
    loadUsage();
  }, [role, user]);

  // Charge usage + historique d'un projet (organisation)
  const loadBillingData = async (orgId: string) => {
    if (!orgId) { setOrgBillingDetail(null); setOrgHistory([]); return; }
    api.get(`/billing/usage/${orgId}`).then(r => setOrgBillingDetail(r.data)).catch(() => {});
    api.get(`/billing/history/${orgId}`).then(r => setOrgHistory(r.data || [])).catch(() => {});
  };

  // Sélection d'un client → ses projets
  const onClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    const projects = allOrgs.filter((o: any) => o.clientId === clientId);
    setClientProjects(projects);
    const firstId = projects[0]?.id || '';
    setSelectedProjectId(firstId);
    loadBillingData(firstId); // charge directement le 1er projet du client
  };

  // Sélection d'un projet → recharge le billing
  const onProjectChange = (projectId: string) => {
    setSelectedProjectId(projectId);
    loadBillingData(projectId);
  };

  const startEdit = (p: any) => { setEditingPlan(p.id); setForm({ name: p.name, price: p.price, wordQuota: p.wordQuota, overagePricePerWord: p.overagePricePerWord }); };
  const savePlan = async () => {
    const updated = plans.map(p => p.id === editingPlan ? { ...p, ...form } : p);
    setPlans(updated);
    setEditingPlan(null);
    alert('✅ Forfait mis à jour localement');
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><DollarSign className="w-6 h-6 text-green-600" /> Gestion des forfaits</h2>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        {/* FILTRE PAR CLIENT */}
        <select
          value={selectedClientId}
          onChange={e => onClientChange(e.target.value)}
          className="px-4 py-2 border rounded-lg text-sm"
        >
          <option value="">Tous les clients</option>
          {clientList.map(c => (
            <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
          ))}
        </select>

        {/* FILTRE PAR PROJET (après choix du client) */}
        {selectedClientId && (
          <select
            value={selectedProjectId}
            onChange={e => onProjectChange(e.target.value)}
            className="px-4 py-2 border rounded-lg text-sm"
          >
            <option value="">Tous les projets</option>
            {clientProjects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-8">
        {plans.map(p => (
          <div key={p.id} className="bg-white rounded-xl border shadow-sm p-5 hover:shadow-md transition">
            <h3 className="font-bold text-lg">{p.name}</h3>
            <p className="text-3xl font-bold text-indigo-600 my-2">{p.price}€<span className="text-sm text-gray-400">/mois</span></p>
            <div className="space-y-2 text-sm text-gray-600">
              <p>📝 {p.wordQuota.toLocaleString()} mots</p>
              <p>💰 {p.overagePricePerWord}€/mot supplémentaire</p>
            </div>
            <button onClick={() => startEdit(p)} className="mt-3 w-full px-3 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-sm hover:bg-indigo-200">Modifier</button>
          </div>
        ))}
      </div>

      {editingPlan && (
        <div className="bg-white rounded-xl border shadow-sm p-5 mb-8 max-w-md">
          <h3 className="font-semibold mb-4">Modifier {plans.find(p => p.id === editingPlan)?.name}</h3>
          <div className="space-y-3">
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Nom" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.price} onChange={e => setForm({...form, price: Number(e.target.value)})} placeholder="Prix (€)" type="number" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.wordQuota} onChange={e => setForm({...form, wordQuota: Number(e.target.value)})} placeholder="Quota de mots" type="number" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <input value={form.overagePricePerWord} onChange={e => setForm({...form, overagePricePerWord: Number(e.target.value)})} placeholder="Prix dépassement / mot" type="number" step="0.001" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <button onClick={savePlan} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 flex items-center gap-2"><Save className="w-4 h-4" /> Enregistrer</button>
          </div>
        </div>
      )}

      <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-purple-600" /> Consommation des organisations</h3>
      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left p-3">Organisation</th>
              <th className="text-left p-3">Forfait</th>
              <th className="text-right p-3">Mots utilisés</th>
              <th className="text-right p-3">Quota</th>
              <th className="text-right p-3">%</th>
              <th className="text-right p-3">Dépassement</th>
              <th className="text-center p-3">Statut</th>
            </tr>
          </thead>
          <tbody>
            {allUsage.map((u, i) => (
              <tr key={u.orgId} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="p-3 font-medium">{u.orgName}</td>
                <td className="p-3">
                  {u.planName === 'Gratuit' ? (
                    <span className="text-xs px-2 py-1 bg-gray-100 rounded-full">Gratuit</span>
                  ) : (
                    <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">✅ Payé</span>
                  )}
                </td>
                <td className="p-3 text-right">{u.wordsUsed.toLocaleString()}</td>
                <td className="p-3 text-right">{u.quota.toLocaleString()}</td>
                <td className="p-3 text-right">
                  <span className={`px-2 py-1 rounded-full text-xs ${u.percentage >= 100 ? 'bg-red-100 text-red-700' : u.percentage >= 80 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                    {u.percentage}%
                  </span>
                </td>
                <td className="p-3 text-right text-red-600">{u.overage > 0 ? `${u.overage.toLocaleString()} mots` : '-'}</td>
                <td className="p-3 text-center">
                  {u.percentage >= 100 ? <AlertTriangle className="w-5 h-5 text-red-600 mx-auto" /> : <CheckCircle className="w-5 h-5 text-green-600 mx-auto" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedProjectId && orgBillingDetail && (
        <div className="bg-white rounded-xl border shadow-sm p-5 mb-8">
          <h3 className="font-semibold text-lg mb-4">
            Détail : {allOrgs.find(o => o.id === selectedProjectId)?.name}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="p-3 bg-indigo-50 rounded-lg">
              <p className="text-xs text-gray-500">Forfait</p>
              <p className="font-bold">{orgBillingDetail.planName}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg">
              <p className="text-xs text-gray-500">Mots utilisés</p>
              <p className="font-bold">{orgBillingDetail.wordsUsed.toLocaleString()}</p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <p className="text-xs text-gray-500">Quota</p>
              <p className="font-bold">{orgBillingDetail.quota.toLocaleString()}</p>
            </div>
            <div className={`p-3 rounded-lg ${orgBillingDetail.percentage >= 100 ? 'bg-red-50' : 'bg-green-50'}`}>
              <p className="text-xs text-gray-500">Utilisation</p>
              <p className={`font-bold ${orgBillingDetail.percentage >= 100 ? 'text-red-600' : 'text-green-600'}`}>
                {orgBillingDetail.percentage}%
              </p>
            </div>
          </div>

          {orgHistory.length > 0 && (
            <>
              <h4 className="font-semibold mb-3">Historique (12 mois)</h4>
              <div className="space-y-2">
                {orgHistory.map((h, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-20">{h.month}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-3">
                      <div className="bg-indigo-500 h-3 rounded-full" style={{ width: `${Math.min((h.wordsUsed / Math.max(...orgHistory.map((x: any) => x.wordsUsed), 1)) * 100, 100)}%` }} />
                    </div>
                    <span className="text-xs text-gray-600 w-24 text-right">{h.wordsUsed.toLocaleString()} mots</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
