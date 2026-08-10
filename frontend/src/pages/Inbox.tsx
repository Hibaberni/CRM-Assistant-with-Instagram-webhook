import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { conversations as convApi, messages as msgApi } from '../lib/api';
import { createSocket } from '../lib/socket';
import { useAuthStore } from '../store/authStore';
import { hasRole } from '../lib/useRole';
import api from '../lib/api';
import { Send, Search, Phone, MessageCircle, MessageSquare, AlertCircle, User, X } from 'lucide-react';

const statusColors: Record<string, string> = {
  NEW: 'bg-blue-100 text-blue-800', AI_IN_PROGRESS: 'bg-purple-100 text-purple-800',
  WAITING_CLIENT: 'bg-yellow-100 text-yellow-800', WAITING_AGENT: 'bg-orange-100 text-orange-800',
  ASSIGNED: 'bg-green-100 text-green-800', SOLD: 'bg-emerald-100 text-emerald-800',
  LOST: 'bg-red-100 text-red-800', CLOSED: 'bg-gray-100 text-gray-800',
};

const platformIcons: Record<string, any> = { INSTAGRAM: MessageCircle, MESSENGER: MessageSquare, WHATSAPP: Phone };

export default function Inbox() {
  const [convList, setConvList] = useState<any[]>([]);
  const [selectedConv, setSelectedConv] = useState<any>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [showNewConv, setShowNewConv] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [agents, setAgents] = useState<any[]>([]);
  const [clientList, setClientList] = useState<any[]>([]);
  const [allOrgs, setAllOrgs] = useState<any[]>([]);
  const [modalClientId, setModalClientId] = useState('');
  const [error, setError] = useState<string | null>(null);

  // ===== NOTES INTERNES =====
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState<any[]>([]);
  const [noteText, setNoteText] = useState('');
  const [generatingNote, setGeneratingNote] = useState(false);

  // ===== RECHERCHE SÉMANTIQUE =====
  const [searchHistory, setSearchHistory] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  // ===== AUTO-COMPLÉTION =====
  const [suggestion, setSuggestion] = useState('');
  const [suggestionLoading, setSuggestionLoading] = useState(false);
  const suggestionTimer = useRef<any>(null);

  // ===== RÉSUMÉ =====
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  // URL params
  const [searchParams] = useSearchParams();
  const filterStatus = searchParams.get('filter');
  const urlOrgId = searchParams.get('orgId');
  const urlClientId = searchParams.get('clientId');

  const [selectedClientId, setSelectedClientId] = useState(urlClientId || '');

  const user = useAuthStore(s => s.user);
  const dashFilter = localStorage.getItem('dashboardOrgFilter');
  const orgId = urlOrgId || dashFilter === 'all' ? '' : (dashFilter || user?.organizationId || localStorage.getItem('activeOrgId') || localStorage.getItem('orgId') || '');
  const initialTargetOrgId = localStorage.getItem('activeOrgId') || orgId;
  const [targetOrgId, setTargetOrgId] = useState(initialTargetOrgId);

  const loadConversations = useCallback(async () => {
    try {
      if (urlOrgId && urlOrgId !== 'undefined') {
        const data = await convApi.list(urlOrgId);
        setConvList(data.data || []);
        return;
      }
      if (user?.role === 'CLIENT' || user?.role === 'MANAGER') {
        const data = await convApi.list('');
        setConvList(data.data || []);
        return;
      }
      if (selectedClientId) {
        const orgsRes = await api.get('/organizations');
        const allOrgs = Array.isArray(orgsRes.data) ? orgsRes.data : [];
        const clientOrgIds = allOrgs
          .filter((o: any) => o.clientId === selectedClientId)
          .map((o: any) => o.id);
        if (clientOrgIds.length === 0) { setConvList([]); return; }
        const promises = clientOrgIds.map((oid: string) => convApi.list(oid));
        const results = await Promise.all(promises);
        const allConvs = results.flatMap((r: any) => r.data || []);
        allConvs.sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        setConvList(allConvs);
      } else {
        const data = await convApi.list('');
        setConvList(data.data || []);
      }
    } catch (e) {
      console.error('Erreur chargement conversations', e);
    }
  }, [urlOrgId, selectedClientId, user]);

  useEffect(() => {
    setSelectedClientId(urlClientId || '');
  }, [urlClientId]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    if (!orgId) return;
    api.get(`/users?organizationId=${orgId}`).then(r => setAgents(r.data || [])).catch(() => {});
  }, [orgId]);

  useEffect(() => {
    Promise.all([
      api.get('/users'),
      api.get('/organizations'),
    ]).then(([users, orgs]) => {
      setClientList((users.data || []).filter((u: any) => u.role === 'CLIENT'));
      setAllOrgs(orgs.data || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedConv?.id) {
      api.get(`/notes?conversationId=${selectedConv.id}`).then(r => setNotes(r.data || [])).catch(() => {});
    }
  }, [selectedConv]);

  useEffect(() => {
    if (!selectedConv) return;
    msgApi.list(selectedConv.id).then(setMsgs);
    const socket = createSocket(orgId);
    socket.on('new_message', (msg: any) => {
      if (msg.conversationId === selectedConv?.id) {
        setMsgs(prev => [...prev, msg]);
      }
      loadConversations();
    });
    socket.on('conversation:updated', (data: any) => {
      if (data.id === selectedConv.id) setSelectedConv((prev: any) => ({ ...prev, ...data }));
    });
    return () => { socket.disconnect(); };
  }, [selectedConv, orgId, loadConversations]);

  const sendMessage = async () => {
    if (!input.trim() || !selectedConv) return;
    try {
      await msgApi.send({ content: input, role: 'USER', type: 'HUMAN', conversationId: selectedConv.id });
      setInput('');
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Erreur lors de l'envoi du message");
    }
  };

  const updateStatus = async (status: string) => {
    if (!selectedConv) return;
    try {
      await convApi.updateStatus(selectedConv.id, status);
      setSelectedConv((prev: any) => ({ ...prev, status }));
      loadConversations();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Erreur de mise à jour du statut');
    }
  };

  const assignConversation = async (userId: string) => {
    if (!selectedConv || !userId) return;
    try {
      await convApi.assign(selectedConv.id, userId);
      setSelectedConv((prev: any) => ({ ...prev, assignedUserId: userId }));
      loadConversations();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Erreur d'assignation");
    }
  };

  const takeOverConversation = async () => {
    if (!selectedConv || !user?.id) return;
    try {
      await convApi.assign(selectedConv.id, user.id);
      await convApi.updateStatus(selectedConv.id, 'ASSIGNED');
      setSelectedConv((prev: any) => ({ ...prev, assignedUserId: user.id, status: 'ASSIGNED' }));
      loadConversations();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Erreur lors de la reprise');
    }
  };

  const disableAI = async () => {
    const currentOrgId = localStorage.getItem('activeOrgId') || orgId;
    if (!currentOrgId) return alert('Erreur : aucune organisation active');
    try {
      await api.patch(`/organizations/${currentOrgId}/settings`, { settings: { aiLevel: 4 } });
      setError(null);
      alert('✅ IA désactivée (mode manuel)');
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Erreur de désactivation de l'IA");
    }
  };

  const addNote = async () => {
    if (!noteText.trim() || !selectedConv) return;
    await api.post('/notes', { conversationId: selectedConv.id, content: noteText.trim() });
    setNoteText('');
    const r = await api.get(`/notes?conversationId=${selectedConv.id}`);
    setNotes(r.data || []);
  };

  const generateTransferNote = async () => {
    if (!selectedConv || generatingNote) return;
    setGeneratingNote(true);
    try {
      const res = await api.post('/notes/generate-transfer', { conversationId: selectedConv.id });
      setNoteText(res.data.note);
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
    setGeneratingNote(false);
  };

  const semanticSearch = async () => {
    if (!searchHistory.trim() || !selectedConv) return;
    try {
      const res = await api.post('/ai/semantic-search', {
        conversationId: selectedConv.id,
        query: searchHistory.trim(),
      });
      setSearchResults(res.data || []);
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const getSuggestion = async (text: string) => {
    if (!text.trim() || text.length < 5 || !selectedConv) { setSuggestion(''); return; }
    setSuggestionLoading(true);
    try {
      const res = await api.post('/ai/suggest', {
        conversationId: selectedConv.id,
        currentText: text,
      });
      setSuggestion(res.data.suggestion || '');
    } catch (e) { setSuggestion(''); }
    setSuggestionLoading(false);
  };

  const handleInputChange = (e: any) => {
    setInput(e.target.value);
    clearTimeout(suggestionTimer.current);
    suggestionTimer.current = setTimeout(() => getSuggestion(e.target.value), 1000);
  };

  const generateSummary = async () => {
    if (!selectedConv || summarizing) return;
    setSummarizing(true);
    try {
      const res = await api.post('/ai/summarize', { conversationId: selectedConv.id });
      setSummary(res.data.summary);
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
    setSummarizing(false);
  };

  const approveAIMessage = async (msg: any) => {
    if (!selectedConv) return;
    try {
      await api.post('/agent/log', { action: 'AI_ACCEPTED', conversationId: selectedConv.id });
      await msgApi.send({ content: msg.content, role: 'ASSISTANT', type: 'AI', conversationId: selectedConv.id });
      setMsgs(prev => prev.filter(m => m.id !== msg.id));
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Erreur d'approbation du message");
    }
  };

  const rejectAIMessage = async (msg: any) => {
    if (!selectedConv) return;
    try {
      await api.post('/agent/log', { action: 'AI_REJECTED', conversationId: selectedConv.id });
      setMsgs(prev => prev.map(m => m.id === msg.id ? { ...m, metadata: { ...m.metadata, rejected: true } } : m));
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Erreur lors du rejet du message");
    }
  };

  const createConversation = async () => {
    if (!newName.trim() || !newMessage.trim() || creating) return;
    setCreating(true);
    try {
      const conv = await convApi.create({ organizationId: targetOrgId, customerName: newName.trim() });
      await msgApi.send({ content: newMessage.trim(), role: 'USER', type: 'HUMAN', conversationId: conv.id });
      setShowNewConv(false);
      setNewName('');
      setNewMessage('');
      setModalClientId('');
      setTargetOrgId(initialTargetOrgId);
      setSelectedConv(conv);
      await loadConversations();
      const msgsData = await msgApi.list(conv.id);
      setMsgs(msgsData);
    } catch (e) {
      console.error('Erreur création conversation', e);
    } finally {
      setCreating(false);
    }
  };

  const filteredConvs = convList
    .filter(c => !search.toLowerCase() || c.customerName?.toLowerCase().includes(search.toLowerCase()))
    .filter(c => !filterStatus || c.status === filterStatus);

  return (
    <div className="flex h-full">
      {error && (
        <div className="fixed top-4 right-4 z-50 bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 max-w-md">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===== PANEL GAUCHE : LISTE DES CONVERSATIONS ===== */}
      <div className="w-96 border-r bg-white flex flex-col">
        <div className="p-3 border-b space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-700">Conversations</h2>
            <button onClick={() => setShowNewConv(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition shadow-sm">
              <span className="text-lg leading-none">+</span> Nouvelle
            </button>
          </div>
          {user?.role === 'ADMIN' && (
            <select value={selectedClientId} onChange={e => setSelectedClientId(e.target.value)}
              className="w-full mb-2 px-3 py-2 border rounded-lg text-sm">
              <option value="">Tous les clients</option>
              {clientList.map(c => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
            </select>
          )}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher..."
              className="w-full pl-9 pr-3 py-2 bg-gray-100 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filteredConvs.length === 0 && (
            <p className="text-gray-400 text-center py-8 text-sm">Aucune conversation</p>
          )}
          {filteredConvs.map(conv => {
            const Icon = platformIcons[conv.platform] || MessageSquare;
            return (
              <div key={conv.id} onClick={() => setSelectedConv(conv)}
                className={`p-3 border-b cursor-pointer hover:bg-gray-50 transition flex items-start gap-3 ${selectedConv?.id === conv.id ? 'bg-indigo-50 border-l-4 border-l-indigo-600' : ''}`}>
                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm truncate">{conv.customerName || 'Inconnu'}</span>
                    <span className="text-xs text-gray-400">{new Date(conv.updatedAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-gray-500 truncate mt-0.5">{conv.messages?.[0]?.content}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Icon className="w-3 h-3 text-gray-400" />
                    {conv.metadata?.urgent && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 font-bold animate-pulse">
                        🚨 Urgent
                      </span>
                    )}
                    {conv.metadata?.sentiment === 'POSITIVE' && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 ml-1">😊</span>
                    )}
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${statusColors[conv.status] || 'bg-gray-100'}`}>
                      {conv.status?.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===== PANEL DROIT : CONVERSATION ===== */}
      <div className="flex-1 flex flex-col">
        {selectedConv ? (
          <>
            {/* Header de la conversation */}
            <div className="p-3 border-b bg-white flex items-center justify-between">
              <div>
                <h3 className="font-semibold">{selectedConv.customerName || 'Inconnu'}</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[selectedConv.status]}`}>
                  {selectedConv.status?.replace('_', ' ')}
                </span>
                {selectedConv.metadata?.urgent && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold ml-2 animate-pulse">
                    🚨 Client mécontent
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button onClick={() => setShowNotes(!showNotes)}
                  className={`px-3 py-1 text-xs rounded-lg ${showNotes ? 'bg-yellow-600 text-white' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'}`}>
                  📝 Rechercher
                </button>
                <button onClick={generateSummary} disabled={summarizing}
                  className="px-3 py-1 text-xs bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  {summarizing ? '...' : '📄 Résumer'}
                </button>
                <select onChange={(e) => assignConversation(e.target.value)} className="text-xs border rounded-lg px-2 py-1 outline-none" defaultValue="">
                  <option value="" disabled>{selectedConv.assignedTo ? selectedConv.assignedTo.name : 'Non assigné'}</option>
                  {agents.map(a => (
                    <option key={a.id} value={a.id} selected={a.id === selectedConv.assignedUserId}>{a.name} ({a.role})</option>
                  ))}
                </select>
                <button onClick={takeOverConversation} className="px-3 py-1 text-xs bg-orange-600 text-white rounded-lg hover:bg-orange-700">
                  🔄 Reprendre
                </button>
                <button onClick={disableAI} className="px-3 py-1 text-xs bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  🤖 Désactiver IA
                </button>
                {hasRole(['ADMIN', 'MANAGER']) && (
                  <>
                    <button onClick={() => updateStatus('SOLD')} className="px-3 py-1 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700">✅ Conclu</button>
                    <button onClick={() => updateStatus('LOST')} className="px-3 py-1 text-xs bg-red-600 text-white rounded-lg hover:bg-red-700">❌ Perdu</button>
                  </>
                )}
              </div>
            </div>

            {/* Panneau notes + recherche sémantique */}
            {showNotes && (
              <div className="p-3 border-b bg-white space-y-4 max-h-64 overflow-y-auto">
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-1">🔍 Recherche dans l'historique</p>
                  <div className="flex gap-2">
                    <input value={searchHistory} onChange={e => setSearchHistory(e.target.value)}
                      placeholder="Ex: prix livraison..." className="flex-1 px-3 py-1.5 text-xs border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
                    <button onClick={semanticSearch} className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700">Rechercher</button>
                  </div>
                  {searchResults.map((r: any, i: number) => (
                    <div key={i} className="text-xs p-2 bg-blue-50 rounded mt-1 border border-blue-100">
                      <span className="font-semibold">{r.role}:</span> {r.content}
                      <span className="text-gray-400 ml-2">{new Date(r.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-1">📝 Notes internes</p>
                  <div className="flex gap-2">
                    <input value={noteText} onChange={e => setNoteText(e.target.value)}
                      placeholder="Note..." className="flex-1 px-3 py-1.5 text-xs border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
                    <button onClick={addNote} className="px-3 py-1.5 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700">Ajouter</button>
                    <button onClick={generateTransferNote} disabled={generatingNote}
                      className="px-3 py-1.5 text-xs bg-yellow-600 text-white rounded-lg hover:bg-yellow-700">
                      {generatingNote ? '...' : 'Générer note'}
                    </button>
                  </div>
                  {notes.map(n => (
                    <div key={n.id} className="text-xs p-2 bg-yellow-50 rounded mt-1 border border-yellow-100">
                      {n.content}
                      <span className="text-gray-400 ml-2">{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Résumé */}
            {summary && (
              <div className="mx-4 mt-3 p-3 bg-purple-50 border border-purple-200 rounded-xl text-sm">
                <p className="text-xs font-medium text-purple-700 mb-1">📄 Résumé de la conversation</p>
                <p className="text-gray-700 whitespace-pre-wrap">{summary}</p>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto bg-gray-50 p-4 space-y-3">
              {msgs.map(msg => {
                // Proposition IA en attente (boîte jaune : Approuver / Rejeter)
                if (msg.type === 'AI_PENDING') {
                  return (
                    <div key={msg.id} className="bg-yellow-50 border border-yellow-200 rounded-xl p-3">
                      <p className="text-xs text-yellow-700 font-medium mb-1">🤖 Proposition IA en attente</p>
                      <p className="text-sm mb-2">{msg.content}</p>
                      <div className="flex gap-2">
                        <button onClick={() => approveAIMessage(msg)}
                          className="px-3 py-1 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700">✓ Approuver</button>
                        <button onClick={() => rejectAIMessage(msg)}
                          className="px-3 py-1 text-xs bg-gray-500 text-white rounded-lg hover:bg-gray-600">❌ Rejeter</button>
                      </div>
                    </div>
                  );
                }
                // Message normal
                return (
                  <div key={msg.id} className={`flex flex-col ${msg.role === 'USER' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm ${msg.role === 'USER' ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-white border rounded-bl-sm'}`}>
                      {msg.content}
                    </div>
                    {msg.role === 'ASSISTANT' && (
                      <div className="flex items-center gap-2 mt-1">
                        {/* Étoiles de feedback */}
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map(star => (
                            <button key={star} onClick={async () => {
                              try {
                                await api.post('/ai/feedback', { messageId: msg.id, rating: star });
                                setMsgs(prev => prev.map(m => m.id === msg.id ? { ...m, metadata: { feedback: { rating: star } } } : m));
                              } catch (e) {}
                            }} className={`text-xs ${msg.metadata?.feedback?.rating >= star ? 'text-yellow-500' : 'text-gray-300 hover:text-yellow-400'}`}>★</button>
                          ))}
                        </div>
                        {/* Bouton rejeter (compté dans /agent-stats) */}
                        <button onClick={() => rejectAIMessage(msg)}
                          className={`text-xs px-1.5 py-0.5 rounded ${msg.metadata?.rejected ? 'bg-red-600 text-white' : 'bg-red-100 text-red-600 hover:bg-red-200'}`}>
                          {msg.metadata?.rejected ? 'Rejeté' : '✗ Rejeter'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {msgs.length === 0 && <p className="text-gray-400 text-center py-8 text-sm">Aucun message</p>}
            </div>

            {/* Zone de saisie */}
            <div className="p-3 border-t bg-white">
              <div className="flex gap-2">
                <input value={input} onChange={handleInputChange} onKeyDown={e => e.key === 'Enter' && sendMessage()}
                  placeholder="Tapez votre message..." className="flex-1 px-4 py-2 border rounded-full outline-none focus:ring-2 focus:ring-indigo-500" />
                <button onClick={sendMessage} className="p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 transition">
                  <Send className="w-5 h-5" />
                </button>
              </div>
              {suggestion && (
                <div className="text-xs text-gray-400 px-4 py-1 flex items-center gap-2">
                  <span className="text-purple-500">🤖 Suggestion :</span>
                  <span className="italic">{suggestion}</span>
                  <button onClick={() => { setInput(prev => prev + suggestion); setSuggestion(''); }}
                    className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-xs hover:bg-purple-200">
                    Tab ⏎
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-400">
            <div className="text-center"><MessageSquare className="w-16 h-16 mx-auto mb-3 opacity-50" /><p>Sélectionnez une conversation</p></div>
          </div>
        )}
      </div>

      {/* ===== MODALE NOUVELLE CONVERSATION ===== */}
      {showNewConv && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => !creating && setShowNewConv(false)}>
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Nouvelle conversation</h3>
              <button onClick={() => !creating && setShowNewConv(false)} className="p-1 hover:bg-gray-100 rounded-lg transition text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom du client</label>
                <input value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="Ex: Jean Dupont"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                  autoFocus />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message initial</label>
                <textarea value={newMessage} onChange={e => setNewMessage(e.target.value)}
                  placeholder="Bonjour, comment puis-je vous aider ?"
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition resize-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Client</label>
                <select value={modalClientId} onChange={e => {
                  const clientId = e.target.value;
                  setModalClientId(clientId);
                  const clientOrgs = clientId ? allOrgs.filter((o: any) => o.clientId === clientId) : [];
                  setTargetOrgId(clientOrgs.length > 0 ? clientOrgs[0].id : '');
                }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none">
                  <option value="">Sélectionner un client...</option>
                  {clientList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              {modalClientId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Projet</label>
                  <select value={targetOrgId} onChange={e => setTargetOrgId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none">
                    {allOrgs.filter((o: any) => o.clientId === modalClientId).map(org => (
                      <option key={org.id} value={org.id}>{org.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => { setShowNewConv(false); setNewName(''); setNewMessage(''); setModalClientId(''); setTargetOrgId(initialTargetOrgId); }}
                disabled={creating} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition disabled:opacity-50">
                Annuler
              </button>
              <button onClick={createConversation} disabled={!newName.trim() || !newMessage.trim() || creating || !targetOrgId}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 flex items-center gap-2">
                {creating ? 'Création...' : 'Créer la conversation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
