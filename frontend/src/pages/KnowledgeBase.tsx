import { useState, useEffect, useCallback } from 'react';
import { Upload, FileText, Trash2, Eye, X, BookOpen, Package, Scale } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useMyOrgs } from '../hooks/useMyOrgs';

const categories = [
  { key: 'FAQ', label: 'FAQ', icon: BookOpen, color: 'bg-blue-100 text-blue-700' },
  { key: 'PRODUIT', label: 'Produits', icon: Package, color: 'bg-green-100 text-green-700' },
  { key: 'POLITIQUE', label: 'Politiques', icon: Scale, color: 'bg-purple-100 text-purple-700' },
  { key: 'AUTRE', label: 'Autres', icon: FileText, color: 'bg-gray-100 text-gray-700' },
];

export default function KnowledgeBase() {
  const [docs, setDocs] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('FAQ');
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredDocs, setFilteredDocs] = useState<any[]>([]);
  const { orgs: myKbOrgs, canFilter: canFilterKb } = useMyOrgs();
  const [uploading, setUploading] = useState(false);

  const user = useAuthStore(s => s.user);
  const orgId = user?.organizationId || localStorage.getItem('orgId');

  const [selectedOrgKb, setSelectedOrgKb] = useState('');

  // ===== FILTRE CLIENT → PROJET (ADMIN) =====
  const [clientList, setClientList] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientProjects, setClientProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [allOrgs, setAllOrgs] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([api.get('/users'), api.get('/organizations')])
      .then(([usersRes, orgsRes]) => {
        setClientList((usersRes.data || []).filter((u: any) => u.role === 'CLIENT'));
        setAllOrgs(Array.isArray(orgsRes.data) ? orgsRes.data : []);
      })
      .catch(() => {});
  }, []);

  const onClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    const projects = allOrgs.filter((o: any) => o.clientId === clientId);
    setClientProjects(projects);
    const firstId = projects[0]?.id || '';
    setSelectedProjectId(firstId);
    setSelectedOrgKb(firstId); // charge les docs du 1er projet du client
  };

  const onProjectChange = (projectId: string) => {
    setSelectedProjectId(projectId);
    setSelectedOrgKb(projectId); // recharge les docs du projet
  };
  // ==========================================

  useEffect(() => {
    const handler = () => {
      const filter = localStorage.getItem('dashboardOrgFilter');
      if (filter === 'all') setSelectedOrgKb('');
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  useEffect(() => {
    if (searchQuery) {
      setFilteredDocs(docs.filter(d => d.title.toLowerCase().includes(searchQuery.toLowerCase()) || d.content?.toLowerCase().includes(searchQuery.toLowerCase())));
    } else {
      setFilteredDocs(docs);
    }
  }, [searchQuery, docs]);

  const loadDocs = useCallback(async () => {
    try {
      if (!canFilterKb) {
        // MANAGER/CLIENT : docs de leurs orgs
        if (myKbOrgs.length === 0) { setDocs([]); return; }
        const promises = myKbOrgs.map((o: any) => api.get(`/knowledge/documents?orgId=${o.id}`));
        const results = await Promise.all(promises);
        setDocs(results.flatMap((r: any) => r.data || []));
      } else {
        // ✅ ADMIN : "Tous les clients" (rien sélectionné) = TOUS les documents
        const id = selectedOrgKb;
        if (!id) {
          const res = await api.get('/knowledge/documents'); // sans orgId = toutes les orgs
          setDocs(res.data || []);
          return;
        }
        // Projet sélectionné → les documents de ce projet
        const res = await api.get(`/knowledge/documents?orgId=${id}`);
        setDocs(res.data || []);
      }
    } catch (e) {
      console.error('Erreur chargement documents', e);
    }
  }, [selectedOrgKb, orgId, myKbOrgs, canFilterKb]);
  useEffect(() => { loadDocs(); }, [loadDocs]);

  const addDoc = async () => {
    if (!title || !content) return;
    try {
      await api.post('/knowledge/documents', { title, content, category, organizationId: selectedOrgKb || orgId });
      setTitle(''); setContent(''); setCategory('FAQ');
      await loadDocs();
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  const deleteDoc = async (id: string) => {
    try { await api.delete(`/knowledge/documents/${id}`); await loadDocs(); }
    catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold text-gray-800 mb-2">Base de connaissances</h2>

      {/* FILTRE ADMIN : CLIENT → PROJET */}
      {canFilterKb ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <select value={selectedClientId} onChange={e => onClientChange(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm max-w-xs">
            <option value="">Tous les clients</option>
            {clientList.map(c => (
              <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
            ))}
          </select>

          {selectedClientId && (
            <select value={selectedProjectId} onChange={e => onProjectChange(e.target.value)}
              className="px-3 py-2 border rounded-lg text-sm max-w-xs">
              <option value="">Tous les projets</option>
              {clientProjects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>
      ) : (
        <p className="text-sm text-gray-500 mb-4">Documents de votre organisation</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Liste des documents */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border shadow-sm p-5">
            <h3 className="font-semibold mb-4">Documents ({docs.length})</h3>
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="🔍 Rechercher dans les documents..." className="w-full px-3 py-2 bg-gray-100 rounded-lg text-sm outline-none mb-4 focus:ring-2 focus:ring-indigo-500" />
            <div className="flex gap-2 mb-4 flex-wrap">
              {categories.map(c => {
                const Icon = c.icon;
                return (
                  <button key={c.key} onClick={() => {}} className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${c.color}`}>
                    <Icon className="w-3 h-3" /> {c.label}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              {filteredDocs.map(doc => {
                const cat = categories.find(c => c.key === (doc as any).category) || categories[3];
                const Icon = cat.icon;
                return (
                  <div key={doc.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                    <div className="flex items-center gap-3 flex-1 cursor-pointer" onClick={() => setSelectedDoc(doc)}>
                      <div className={`w-8 h-8 rounded-lg ${cat.color} flex items-center justify-center`}><Icon className="w-4 h-4" /></div>
                      <div><p className="font-medium text-sm">{doc.title}</p><p className="text-xs text-gray-400">{cat.label} • {new Date(doc.createdAt || Date.now()).toLocaleDateString()}</p></div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setSelectedDoc(doc)} className="p-1 text-gray-400 hover:text-indigo-600"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => deleteDoc(doc.id)} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                );
              })}
              {filteredDocs.length === 0 && <p className="text-gray-400 text-sm text-center py-4">Aucun document. Ajoutez-en un !</p>}
            </div>
          </div>
        </div>

        {/* Ajout de document */}
        <div>
          <div className="bg-white rounded-xl border shadow-sm p-5">
            <h3 className="font-semibold mb-4">Ajouter un document</h3>
            <div className="space-y-3">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-indigo-400 transition cursor-pointer"
                onClick={() => document.getElementById('file-upload')?.click()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  const formData = new FormData();
                  formData.append('file', file);
                  formData.append('organizationId', selectedOrgKb || orgId);
                  formData.append('category', category);
                  try {
                    const res = await api.post('/knowledge/upload', formData);
                    alert(`✅ PDF importé ! Texte extrait: ${res.data.textLength} caractères`);
                    await loadDocs();
                  } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
                  setUploading(false);
                }}
                onDragOver={e => e.preventDefault()}>
                {uploading ? (
                  <div className="animate-spin w-8 h-8 mx-auto border-2 border-indigo-600 border-t-transparent rounded-full" />
                ) : (
                  <>
                    <Upload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                    <p className="text-sm text-gray-500">Cliquez ou glissez un fichier (PDF, TXT)</p>
                  </>
                )}
                <input id="file-upload" type="file" accept=".pdf,.txt" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  const formData = new FormData();
                  formData.append('file', file);
                  formData.append('organizationId', selectedOrgKb || orgId);
                  formData.append('category', category);
                  try {
                    const res = await api.post('/knowledge/upload', formData);
                    alert(`✅ PDF importé ! Texte extrait: ${res.data.textLength} caractères`);
                    await loadDocs();
                  } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
                  setUploading(false);
                }} />
              </div>
              <div className="border-t pt-3 space-y-2">
                <p className="text-sm font-medium">Ou ajoutez du texte</p>
                <select value={category} onChange={e => setCategory(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm outline-none">
                  {categories.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Titre" className="w-full px-3 py-2 border rounded-lg text-sm outline-none" />
                <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Contenu..." rows={4} className="w-full px-3 py-2 border rounded-lg text-sm outline-none resize-none" />
                <button onClick={addDoc} className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm hover:bg-indigo-700">Ajouter</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal visualisation */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedDoc(null)}>
          <div className="bg-white rounded-2xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">{selectedDoc.title}</h3>
              <button onClick={() => setSelectedDoc(null)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-gray-400 mb-3">Ajouté le {new Date(selectedDoc.createdAt || Date.now()).toLocaleDateString()}</p>
            <div className="bg-gray-50 rounded-lg p-4 text-sm whitespace-pre-wrap max-h-96 overflow-y-auto">{selectedDoc.content}</div>
          </div>
        </div>
      )}
    </div>
  );
}
