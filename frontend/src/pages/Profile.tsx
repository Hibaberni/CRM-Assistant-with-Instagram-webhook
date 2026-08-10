import { useState, useEffect } from 'react';
import { User, Shield, CheckCircle, XCircle, Lock, Eye, EyeOff } from 'lucide-react';
import api from '../lib/api';
import { getUserRole } from '../lib/useRole';

const rolePermissions: Record<string, any> = {
  ADMIN: { label: 'Administrateur', features: [
    { name: 'Gérer les organisations', allowed: true },
    { name: 'Gérer les canaux Instagram', allowed: true },
    { name: 'Gérer les utilisateurs', allowed: true },
    { name: 'Configurer la base de connaissances', allowed: true },
    { name: "Configurer l'assistant IA", allowed: true },
    { name: 'Consulter la boîte de réception', allowed: true },
    { name: 'Assigner des conversations', allowed: true },
    { name: 'Consulter le tableau de bord', allowed: true },
    { name: 'Clôturer des conversations', allowed: true },
    { name: 'Valider les réponses IA', allowed: true },
    { name: 'Prendre le contrôle total (N4)', allowed: true },
    { name: 'Voir tous les clients', allowed: true },
  ]},
  MANAGER: { label: 'Manager', features: [
    { name: 'Consulter la boîte de réception', allowed: true },
    { name: 'Assigner des conversations', allowed: true },
    { name: 'Réassigner des conversations', allowed: true },
    { name: 'Reprendre une conversation', allowed: true },
    { name: 'Consulter le tableau de bord', allowed: true },
    { name: 'Clôturer des conversations', allowed: true },
    { name: 'Gérer les organisations', allowed: false },
    { name: 'Gérer les utilisateurs', allowed: false },
    { name: "Configurer l'IA", allowed: false },
    { name: 'Voir tous les clients', allowed: false },
  ]},
  AGENT: { label: 'Agent', features: [
    { name: 'Consulter la boîte de réception', allowed: true },
    { name: 'Répondre aux conversations', allowed: true },
    { name: 'Valider les réponses IA (N2)', allowed: true },
    { name: 'Prendre le contrôle total (N4)', allowed: true },
    { name: 'Mettre à jour le statut', allowed: true },
    { name: "Consulter l'historique", allowed: true },
    { name: 'Assigner des conversations', allowed: false },
    { name: 'Consulter le tableau de bord', allowed: false },
    { name: 'Clôturer des conversations', allowed: false },
    { name: 'Gérer les paramètres', allowed: false },
  ]},
  CLIENT: { label: 'Client', features: [
    { name: 'Voir mes conversations', allowed: true },
    { name: 'Voir les réponses IA', allowed: true },
    { name: "Consulter mon historique", allowed: true },
    { name: 'Gérer les paramètres', allowed: false },
    { name: 'Voir les autres clients', allowed: false },
  ]},
};

export default function Profile() {
  const role = getUserRole() || 'AGENT';
  const data = rolePermissions[role] || rolePermissions.AGENT;
  const [user, setUser] = useState<any>(null);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showFeatures, setShowFeatures] = useState(false);

  useEffect(() => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUser({ email: payload.email, role: payload.role, id: payload.sub });
      }
    } catch {}
  }, []);

  const changePassword = async () => {
    if (!oldPassword || !newPassword) return alert('Remplissez tous les champs');
    if (newPassword.length < 4) return alert('Minimum 4 caractères');
    try {
      await api.patch(`/users/${user.id}/password`, { oldPassword, newPassword });
      setOldPassword(''); setNewPassword(''); setSaved(true); setTimeout(() => setSaved(false), 2000);
    } catch (e: any) { alert('Erreur: ' + (e.response?.data?.message || e.message)); }
  };

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><User className="w-6 h-6 text-indigo-600" /> Mon profil</h2>
      <div className="bg-white rounded-xl border shadow-sm p-6 max-w-2xl">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-indigo-100 flex items-center justify-center"><Shield className="w-8 h-8 text-indigo-600" /></div>
          <div><p className="text-xl font-bold">{user?.email || 'Utilisateur'}</p><p className="text-sm text-gray-500">Rôle: {role}</p></div>
        </div>

        <div className="border-t pt-4 mb-6">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Lock className="w-5 h-5" /> Changer le mot de passe</h3>
          <div className="space-y-2 max-w-sm">
            <input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} placeholder="Ancien mot de passe" className="w-full px-3 py-2 border rounded-lg text-sm" />
            <div className="flex gap-2">
              <input type={showPwd ? 'text' : 'password'} value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Nouveau mot de passe" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
              <button onClick={() => setShowPwd(!showPwd)} className="p-2 text-gray-400 border rounded-lg">{showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
            </div>
            <button onClick={changePassword} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">{saved ? '✅ Fait' : 'Changer le mot de passe'}</button>
          </div>
        </div>

        <div className="border-t pt-4">
          <button onClick={() => setShowFeatures(!showFeatures)} className="flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-medium mb-3">
            <Shield className="w-5 h-5" />
            {showFeatures ? '▼' : '▶'} Voir les fonctionnalités ({data.label})
          </button>
          {showFeatures && (
            <div className="space-y-1 animate-fadeIn">
              {data.features.map((f: any, i: number) => (
                <div key={i} className={`flex items-center gap-3 p-2 rounded-lg ${f.allowed ? 'bg-green-50' : 'bg-red-50'}`}>
                  {f.allowed ? <CheckCircle className="w-5 h-5 text-green-600" /> : <XCircle className="w-5 h-5 text-red-400" />}
                  <span className={`text-sm ${f.allowed ? 'text-gray-800' : 'text-gray-400'}`}>{f.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
