import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Building2, ArrowLeft, Bot, User, BotMessageSquare } from 'lucide-react';
import api from '../lib/api';

export default function ClientDashboard() {
  const { orgId } = useParams();
  const navigate = useNavigate();
  const [org, setOrg] = useState<any>(null);
  const [convs, setConvs] = useState<any[]>([]);
  const [selectedConv, setSelectedConv] = useState<any>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [aiLevel, setAiLevel] = useState(1);
  const [error, setError] = useState('');
  const [replyMode, setReplyMode] = useState<'AI' | 'HUMAN'>('AI');
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    if (!orgId) return;
    api.get(`/organizations/${orgId}`).then(r => { setOrg(r.data); if (r.data.settings?.aiLevel) setAiLevel(r.data.settings.aiLevel); }).catch(() => {});
    loadConvs();
  }, [orgId]);

  const loadConvs = () => {
    setError('Chargement...');
api.get(`/conversations?orgId=${orgId}&limit=50`)
      .then(r => { setConvs(r.data.data || []); setError(''); })
      .catch(e => { setError('Erreur: ' + (e.response?.status || e.message)); });
  };

  const selectConv = async (conv: any) => {
    setSelectedConv(conv);
    const res = await api.get(`/messages/${conv.id}`);
    setMsgs(res.data || []);
  };

  const sendReply = async () => {
    if (!replyText.trim() || !selectedConv) return;
    await api.post('/messages', {
      content: replyText,
      role: replyMode === 'AI' ? 'ASSISTANT' : 'USER',
      type: replyMode,
      conversationId: selectedConv.id,
    });
    setMsgs(prev => [...prev, { id: Date.now().toString(), content: replyText, role: replyMode === 'AI' ? 'ASSISTANT' : 'USER', type: replyMode, createdAt: new Date().toISOString() }]);
    setReplyText('');
    await api.patch(`/conversations/${selectedConv.id}/status`, { status: replyMode === 'AI' ? 'AI_IN_PROGRESS' : 'ASSIGNED' });
    loadConvs();
  };

  const saveAiLevel = async (level: number) => {
    if (!orgId) return alert('Erreur : ID organisation introuvable');
    try {
      await api.patch(`/organizations/${orgId}/settings`, { settings: { aiLevel: level } });
      loadConvs();
    } catch (e: any) {
      alert('Erreur: ' + (e.response?.data?.message || e.message));
    }
  };

  const aiAnswerAll = async () => {
    if (!confirm('Lancer l\'IA sur tous les messages en attente ?')) return;
    for (const conv of convs) {
      try {
        if (aiLevel === 1) {
          await api.patch(`/conversations/${conv.id}/status`, { status: 'AI_IN_PROGRESS' });
        } else if (aiLevel === 2) {
          await api.patch(`/conversations/${conv.id}/status`, { status: 'AI_IN_PROGRESS' });
          await api.post('/messages', {
            content: '(Réponse IA proposée - en attente de validation)',
            role: 'ASSISTANT', type: 'AI', conversationId: conv.id,
          });
        } else if (aiLevel === 3) {
          await api.patch(`/conversations/${conv.id}/status`, { status: 'WAITING_AGENT' });
        }
      } catch(e) { console.log('Erreur sur', conv.id); }
    }
    loadConvs();
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <button onClick={() => navigate('/organizations')} className="flex items-center gap-1 text-gray-500 hover:text-indigo-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> Retour clients
      </button>

      {org && (
        <>
          <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><Building2 className="w-6 h-6 text-indigo-600" /> {org.name}</h2>

          {/* Niveau IA + Mode réponse */}
          <div className="bg-white rounded-xl border shadow-sm p-4 mb-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-purple-600" />
              <select value={aiLevel} onChange={e => { const level = Number(e.target.value); setAiLevel(level); saveAiLevel(level); }} className="border rounded-lg px-2 py-1 text-sm">
                <option value={1}>Auto</option>
                <option value={2}>Validation</option>
                <option value={3}>Transfert</option>
                <option value={4}>Manuel</option>
              </select>
            </div>
            <div className="flex items-center gap-2 border-l pl-4">
              <button onClick={() => setReplyMode('AI')} className={`px-3 py-1 rounded-lg text-sm flex items-center gap-1 ${replyMode === 'AI' ? 'bg-purple-600 text-white' : 'bg-gray-100'}`}><BotMessageSquare className="w-4 h-4" /> IA</button>
              <button onClick={() => setReplyMode('HUMAN')} className={`px-3 py-1 rounded-lg text-sm flex items-center gap-1 ${replyMode === 'HUMAN' ? 'bg-indigo-600 text-white' : 'bg-gray-100'}`}><User className="w-4 h-4" /> Humain</button>
            </div>
            <button onClick={aiAnswerAll} className="ml-auto bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-1 hover:opacity-90">
              <Bot className="w-4 h-4" /> IA répond à tout
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Liste conversations */}
            <div className="bg-white rounded-xl border shadow-sm p-4">
              <h3 className="font-semibold mb-3">Messages ({convs.length})</h3>
              {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
              <button onClick={async () => {
                const name = prompt('Nom du client :') || 'Client';
                const msg = prompt('Message :') || 'Bonjour';
                try {
                  // Créer d'abord la conversation
                  const convRes = await api.post('/conversations', {
                    organizationId: orgId,
                    customerName: name,
                    platform: 'INSTAGRAM'
                  });
                  const convId = convRes.data.id || convRes.data;
                  // Envoyer le message
                  await api.post('/messages', {
                    content: msg,
                    role: 'USER',
                    type: 'SYSTEM',
                    conversationId: convId,
                  });
                  loadConvs();
                } catch (e: any) {
                  alert('Erreur: ' + (e.response?.data?.message || e.message));
                }
              }} className="w-full mb-3 p-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700">
                + Nouveau message test
              </button>
              {convs.map(conv => (
                <div key={conv.id} onClick={() => selectConv(conv)} className={`p-3 rounded-lg cursor-pointer mb-2 ${selectedConv?.id === conv.id ? 'bg-indigo-50 border border-indigo-200' : 'bg-gray-50 hover:bg-gray-100'}`}>
                  <p className="font-medium text-sm">{conv.customerName || 'Client'}</p>
                  <p className="text-xs text-gray-500 truncate">{conv.messages?.[0]?.content}</p>
                  <p className="text-xs text-gray-400 mt-1">{new Date(conv.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>

            {/* Discussion */}
            {selectedConv ? (
              <div className="bg-white rounded-xl border shadow-sm p-4 flex flex-col">
                <h3 className="font-semibold mb-3">Discussion avec {selectedConv.customerName || 'Client'}</h3>
                <div className="flex-1 space-y-2 mb-3 max-h-96 overflow-y-auto">
                  {msgs.map(msg => (
                    <div key={msg.id} className={`flex ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] p-3 rounded-xl text-sm ${msg.role === 'USER' ? 'bg-indigo-600 text-white' : msg.type === 'AI' ? 'bg-purple-100' : 'bg-gray-100'}`}>
                        <p className="text-xs font-semibold mb-1">{msg.role === 'USER' ? '👤 Client' : msg.type === 'AI' ? '🤖 IA' : '👨‍💼 Agent'}</p>
                        <p>{msg.content}</p>
                        <p className="text-xs opacity-70 mt-1">{new Date(msg.createdAt).toLocaleTimeString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={replyText} onChange={e => setReplyText(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendReply()} placeholder="Votre réponse..." className="flex-1 px-3 py-2 border rounded-lg text-sm" />
                  <button onClick={sendReply} className={`px-4 py-2 rounded-lg text-white text-sm ${replyMode === 'AI' ? 'bg-purple-600' : 'bg-indigo-600'}`}>
                    {replyMode === 'AI' ? '🤖' : '👤'} Envoyer
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl border shadow-sm p-4 flex items-center justify-center text-gray-400 h-64">
                <p>Sélectionnez un message</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}