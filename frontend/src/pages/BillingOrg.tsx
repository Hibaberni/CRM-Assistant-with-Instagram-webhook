import { useState, useEffect } from 'react';
import { DollarSign, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useMyOrgs } from '../hooks/useMyOrgs';

export default function BillingOrg() {
  const user = useAuthStore(s => s.user);
  const orgId = user?.organizationId || '';
  const [usage, setUsage] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const { orgs: billingOrgs, canFilter: canFilterBilling } = useMyOrgs();
  const [selectedOrg, setSelectedOrg] = useState('');

  useEffect(() => {
    api.get('/billing/plans').then(r => setPlans(r.data || [])).catch(() => {});
    if (billingOrgs.length > 0) {
      setSelectedOrg(billingOrgs[0].id);
    }
  }, [billingOrgs]);

  useEffect(() => {
    const id = selectedOrg || orgId;
    if (!id) return;
    api.get(`/billing/usage/${id}`).then(r => setUsage(r.data)).catch(() => {});
    api.get(`/billing/history/${id}`).then(r => setHistory(r.data || [])).catch(() => {});
  }, [selectedOrg, orgId]);

  const changePlan = async (planId: string) => {
    const id = selectedOrg || orgId;
    const plan = plans.find(p => p.id === planId);
    if (!plan) return;
    if (plan.price === 0) {
      await api.post(`/billing/plan/${id}`, { planId });
      const r = await api.get(`/billing/usage/${id}`);
      setUsage(r.data);
      alert('✅ Forfait gratuit activé');
      return;
    }
    try {
      const res = await api.post(`/billing/checkout/${id}`, { planId });
      if (res.data.url) window.location.href = res.data.url;
    } catch (e: any) {
      alert('Erreur: ' + (e.response?.data?.message || e.message));
    }
  };

  const maxHist = Math.max(...history.map((h: any) => h.wordsUsed), 1);

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><DollarSign className="w-6 h-6 text-green-600" /> Facturation</h2>

      {canFilterBilling && billingOrgs.length > 1 && (
        <select value={selectedOrg} onChange={e => setSelectedOrg(e.target.value)}
          className="w-full max-w-md px-3 py-2 border rounded-lg text-sm mb-4">
          {billingOrgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}

      {usage && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-xl border shadow-sm p-5">
              <p className="text-sm text-gray-500">Forfait</p>
              <p className="text-2xl font-bold text-indigo-600">{usage.planName}</p>
              <p className="text-xs text-gray-400">{usage.month}</p>
            </div>
            <div className="bg-white rounded-xl border shadow-sm p-5">
              <p className="text-sm text-gray-500">Mots utilisés</p>
              <p className="text-2xl font-bold">{usage.wordsUsed.toLocaleString()}</p>
              <p className="text-xs text-gray-400">sur {usage.quota.toLocaleString()} mots</p>
            </div>
            <div className="bg-white rounded-xl border shadow-sm p-5">
              <p className="text-sm text-gray-500">Utilisation</p>
              <div className="flex items-center gap-2">
                <p className={`text-2xl font-bold ${usage.percentage >= 100 ? 'text-red-600' : usage.percentage >= 80 ? 'text-yellow-600' : 'text-green-600'}`}>
                  {usage.percentage}%
                </p>
                {usage.percentage >= 100 ? <AlertTriangle className="w-6 h-6 text-red-600" /> : <CheckCircle className="w-6 h-6 text-green-600" />}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border shadow-sm p-5 mb-6">
            <div className="flex justify-between text-sm mb-2">
              <span>Consommation mensuelle</span>
              <span>{usage.wordsUsed.toLocaleString()} / {usage.quota.toLocaleString()} mots</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
              <div className={`h-4 rounded-full ${usage.percentage >= 100 ? 'bg-red-500' : usage.percentage >= 80 ? 'bg-yellow-500' : 'bg-green-500'}`}
                style={{ width: `${Math.min(usage.percentage, 100)}%` }} />
            </div>
          </div>
        </>
      )}

      <div className="bg-white rounded-xl border shadow-sm p-5 mb-6">
        <h3 className="font-semibold mb-4">Changer de forfait</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {plans.map(p => (
            <button key={p.id} onClick={() => changePlan(p.id)}
              className={`p-3 rounded-lg border text-left hover:shadow-md ${usage?.planName === p.name ? 'border-indigo-500 bg-indigo-50' : 'hover:border-indigo-300'}`}>
              <p className="font-bold">{p.name}</p>
              <p className="text-lg font-bold text-indigo-600">{p.price}€<span className="text-xs">/mois</span></p>
              <p className="text-xs text-gray-500">{p.wordQuota.toLocaleString()} mots</p>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border shadow-sm p-5">
        <h3 className="font-semibold mb-4 flex items-center gap-2"><RefreshCw className="w-5 h-5 text-purple-600" /> Historique</h3>
        <div className="space-y-2">
          {history.map((h: any, i: number) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-xs text-gray-500 w-20">{h.month}</span>
              <div className="flex-1 bg-gray-100 rounded-full h-3">
                <div className="bg-indigo-500 h-3 rounded-full" style={{ width: `${(h.wordsUsed / maxHist) * 100}%` }} />
              </div>
              <span className="text-xs text-gray-600 w-24 text-right">{h.wordsUsed.toLocaleString()} mots</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
