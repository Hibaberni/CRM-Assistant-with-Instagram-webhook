import { useState, useEffect } from 'react';
import { Bot, Activity, Building2, Search, BarChart3 } from 'lucide-react';
import api from '../lib/api';

export default function AiMonitor() {
  const [data, setData] = useState<any>(null);
  const [dailyStats, setDailyStats] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedOrg, setSelectedOrg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/ai/monitor').then(r => { setData(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    api.get('/ai/daily-stats').then(r => setDailyStats(r.data || [])).catch(() => {});
  }, []);

  if (loading) return <div className="p-6 text-center text-gray-400">Chargement...</div>;
  if (!data) return <div className="p-6 text-center text-red-500">Erreur de chargement</div>;

  const filteredLogs = data.logs.filter((log: any) => {
    const matchSearch = !search || log.conversationName.toLowerCase().includes(search.toLowerCase()) ||
      JSON.stringify(log.details).toLowerCase().includes(search.toLowerCase());
    const matchOrg = !selectedOrg || log.organizationId === selectedOrg;
    return matchSearch && matchOrg;
  });

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><Bot className="w-6 h-6 text-purple-600" /> Moniteur IA</h2>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border shadow-sm p-4">
          <p className="text-xs text-gray-500">Messages IA totaux</p>
          <p className="text-2xl font-bold text-purple-600">{data.stats.totalAiMessages}</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-4">
          <p className="text-xs text-gray-500">Conversations</p>
          <p className="text-2xl font-bold text-blue-600">{data.stats.totalConversations}</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-4">
          <p className="text-xs text-gray-500">Gérées par IA</p>
          <p className="text-2xl font-bold text-green-600">{data.stats.aiConversations}</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-4">
          <p className="text-xs text-gray-500">Taux IA</p>
          <p className="text-2xl font-bold text-orange-600">
            {data.stats.totalConversations > 0
              ? Math.round((data.stats.aiConversations / data.stats.totalConversations) * 100)
              : 0}%
          </p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher dans les logs..."
            className="w-full pl-9 pr-3 py-2 bg-white border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <select value={selectedOrg} onChange={e => setSelectedOrg(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm">
          <option value="">Toutes les organisations</option>
          {data.organizations.map((o: any) => (
            <option key={o.id} value={o.id}>{o.name} ({o.conversations} conv.)</option>
          ))}
        </select>
      </div>

      {/* Graphique journalier */}
      {dailyStats.length > 0 && (
        <div className="bg-white rounded-xl border shadow-sm p-5 mb-6">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-600" /> Messages IA (30 jours)
          </h3>
          <div className="flex items-end gap-1 h-32 overflow-x-auto pb-2">
            {dailyStats.map((d: any, i: number) => {
              const max = Math.max(...dailyStats.map((x: any) => x.count), 1);
              const height = (d.count / max) * 100;
              const isToday = i === dailyStats.length - 1;
              return (
                <div key={d.date} className="flex flex-col items-center flex-shrink-0" style={{ width: `${100 / dailyStats.length}%`, minWidth: '20px' }}>
                  <div
                    className={`w-full rounded-t ${isToday ? 'bg-purple-600' : 'bg-indigo-400'} hover:bg-purple-500 transition cursor-pointer`}
                    style={{ height: `${Math.max(height, 2)}%` }}
                    title={`${d.date}: ${d.count} messages`}
                  />
                  <span className="text-[8px] text-gray-400 mt-1 truncate w-full text-center">
                    {new Date(d.date).toLocaleDateString('fr', { day: '2-digit', month: '2-digit' })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tableau des organisations */}
      <div className="bg-white rounded-xl border shadow-sm p-5 mb-6">
        <h3 className="font-semibold mb-3 flex items-center gap-2"><Building2 className="w-5 h-5 text-indigo-600" /> Organisations</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="text-left pb-2">Nom</th>
                <th className="text-right pb-2">Conversations</th>
              </tr>
            </thead>
            <tbody>
              {data.organizations.map((o: any) => (
                <tr key={o.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="py-2 font-medium">{o.name}</td>
                  <td className="py-2 text-right">{o.conversations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Logs d'activité */}
      <div className="bg-white rounded-xl border shadow-sm p-5">
        <h3 className="font-semibold mb-3 flex items-center gap-2">
          <Activity className="w-5 h-5 text-purple-600" /> Dernières réponses IA ({filteredLogs.length})
        </h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {filteredLogs.map((log: any) => {
            const isError = log.action === 'AI_ERROR' || log.action === 'AI_NO_CONTEXT' || log.action === 'AI_NEGATIVE_SENTIMENT';
            const details = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
            return (
              <div key={log.id} className={`p-3 rounded-lg text-sm ${isError ? 'bg-red-50 border border-red-200' : 'bg-gray-50'}`}>
                <div className="flex justify-between items-start mb-1">
                  <span className={`font-medium ${isError ? 'text-red-700' : 'text-purple-700'}`}>
                    {log.conversationName} {isError && '⚠️'}
                  </span>
                  <span className="text-xs text-gray-400">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
                {log.action === 'AI_NO_CONTEXT' && (
                  <p className="text-orange-600 font-semibold text-xs mb-1">⚠️ Aucun document pertinent trouvé</p>
                )}
                {log.action === 'AI_ERROR' && (
                  <p className="text-red-600 font-semibold text-xs mb-1">❌ Erreur modèle : {details?.error?.substring(0, 100)}</p>
                )}
                {log.action === 'AI_NEGATIVE_SENTIMENT' && (
                  <p className="text-red-600 font-semibold text-xs mb-1">🚨 Client mécontent : {details?.message?.substring(0, 80)}</p>
                )}
                {log.action === 'AI_RESPONSE' && (
                  <>
                    <p className="text-gray-500 text-xs"><span className="font-medium">Client :</span> {details?.message?.substring(0, 100)}</p>
                    <p className="text-gray-700 text-xs mt-1"><span className="font-medium text-purple-600">IA :</span> {details?.reply?.substring(0, 150)}</p>
                  </>
                )}
              </div>
            );
          })}
          {filteredLogs.length === 0 && <p className="text-gray-400 text-center py-4">Aucun log trouvé</p>}
        </div>
      </div>
    </div>
  );
}