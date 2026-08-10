import { useState } from 'react';
import { Building2, LogIn } from 'lucide-react';
import api from '../lib/api';

export default function ClientPortal() {
  const [step, setStep] = useState<'login' | 'convs'>('login');
  const [orgId, setOrgId] = useState('');
  const [orgName, setOrgName] = useState('');
  const [error, setError] = useState('');
  const [orgInfo, setOrgInfo] = useState<any>(null);
  const [convs, setConvs] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [sending, setSending] = useState(false);

  const connect = async () => {
    setError('');
    if (!orgId.trim() || !orgName.trim()) return setError('Veuillez remplir tous les champs');
    try {
      // Vérifier que l'organisation existe avec cet ID et ce nom
      const res = await api.get(`/organizations/${orgId}`);
      const org = res.data;
      if (!org) return setError('Organisation introuvable');
      if (org.name?.toLowerCase() !== orgName.trim().toLowerCase()) return setError('Nom incorrect pour cet ID');
      setOrgInfo(org);
      const convRes = await api.get(`/conversations?orgId=${orgId}&limit=50`);
      setConvs(convRes.data.data || []);
      setStep('convs');
    } catch (e: any) {
      setError('Erreur : ' + (e.response?.data?.message || 'Organisation introuvable'));
    }
  };

  const selectConv = async (c: any) => {
    setSelected(c);
    const r = await api.get(`/messages/${c.id}`);
    setMsgs(r.data || []);
    setNewMsg('');
  };

  const sendQuestion = async () => {
    if (!newMsg.trim() || !selected || sending) return;
    setSending(true);
    try {
      await api.post('/messages', {
        content: newMsg.trim(),
        role: 'USER',
        type: 'SYSTEM',
        conversationId: selected.id,
      });
      setMsgs(prev => [...prev, {
        id: Date.now().toString(),
        content: newMsg.trim(),
        role: 'USER',
        type: 'SYSTEM',
        createdAt: new Date().toISOString(),
        conversationId: selected.id,
      }]);
      setNewMsg('');
    } catch (e: any) {
      alert('Erreur: ' + (e.response?.data?.message || e.message));
    } finally {
      setSending(false);
    }
  };

  if (step === 'login') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-blue-100">
        <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md space-y-4">
          <h2 className="text-2xl font-bold text-center text-gray-800 flex items-center justify-center gap-2">
            <Building2 className="w-6 h-6 text-indigo-600" /> Espace Client
          </h2>
          <p className="text-sm text-center text-gray-500">Connectez-vous à votre organisation</p>
          <input value={orgId} onChange={e => setOrgId(e.target.value)} placeholder="ID de l'organisation" className="w-full px-4 py-2 border rounded-lg" />
          <input value={orgName} onChange={e => setOrgName(e.target.value)} placeholder="Nom de l'organisation" className="w-full px-4 py-2 border rounded-lg" />
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
          <button onClick={connect} className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 transition font-medium flex items-center justify-center gap-2">
            <LogIn className="w-5 h-5" /> Se connecter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Building2 className="w-6 h-6 text-indigo-600" /> {orgInfo?.name || 'Organisation'}
        </h2>
        <button onClick={() => { setStep('login'); setSelected(null); setMsgs([]); }} className="text-sm text-indigo-600 hover:underline">
          Changer d'organisation
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border shadow-sm p-4">
          <h3 className="font-semibold mb-3">Conversations ({convs.length})</h3>
          {convs.map(c => (
            <div key={c.id} onClick={() => selectConv(c)} className={`p-3 rounded-lg cursor-pointer mb-2 ${selected?.id === c.id ? 'bg-indigo-50 border' : 'bg-gray-50 hover:bg-gray-100'}`}>
              <p className="font-medium text-sm">{c.customerName || 'Client'}</p>
              <p className="text-xs text-gray-500">{c.status}</p>
            </div>
          ))}
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-4">
          <h3 className="font-semibold mb-3">Messages</h3>
          {selected ? (
            <>
              <div className="space-y-2 max-h-[400px] overflow-y-auto mb-3">
                {msgs.map(m => (
                  <div key={m.id} className={`flex ${m.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] p-3 rounded-xl text-sm ${m.role === 'USER' ? 'bg-indigo-600 text-white' : m.type === 'AI' ? 'bg-purple-100' : 'bg-gray-100'}`}>
                      <p className="text-xs font-semibold mb-1">{m.type === 'AI' ? '🤖 IA' : '👤 Client'}</p>
                      <p>{m.content}</p>
                    </div>
                  </div>
                ))}
              </div>
              {/* Zone de saisie */}
              <div className="flex gap-2">
                <input value={newMsg} onChange={e => setNewMsg(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendQuestion()}
                  placeholder="Posez votre question..."
                  className="flex-1 px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
                <button onClick={sendQuestion} disabled={sending || !newMsg.trim()}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50">
                  {sending ? '...' : 'Envoyer'}
                </button>
              </div>
            </>
          ) : <p className="text-gray-400 text-center py-8">Sélectionnez une conversation</p>}
        </div>
      </div>
    </div>
  );
}
