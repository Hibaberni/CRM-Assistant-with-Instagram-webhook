import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('MANAGER');
  const [isRegister, setIsRegister] = useState(false);
  const setAuth = useAuthStore(s => s.setAuth);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = isRegister
        ? await auth.register({ email, password, name, role })
        : await auth.login(email, password);
      setAuth(data.access_token, data.user);
      navigate('/inbox');
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Erreur');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-blue-100">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md space-y-4">
        <h2 className="text-2xl font-bold text-center">{isRegister ? 'Créer un compte' : 'Connexion'}</h2>
        {isRegister && (
          <>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Nom" className="w-full px-4 py-2 border rounded-lg" required />
            <select value={role} onChange={e => setRole(e.target.value)} className="w-full px-4 py-2 border rounded-lg">
              <option value="ADMIN">Admin</option>
              <option value="MANAGER">Manager</option>
              {/* <option value="AGENT">Agent</option> À SUPPRIMER */}
              <option value="CLIENT">Client</option>
            </select>
          </>
        )}
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" className="w-full px-4 py-2 border rounded-lg" required />
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mot de passe" className="w-full px-4 py-2 border rounded-lg" required />
        <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 font-medium">
          {isRegister ? "S'inscrire" : 'Se connecter'}
        </button>
        <p className="text-center text-sm text-gray-500">
          {isRegister ? 'Déjà un compte ?' : 'Pas de compte ?'}
          <button type="button" onClick={() => setIsRegister(!isRegister)} className="ml-1 text-indigo-600 hover:underline">
            {isRegister ? 'Connectez-vous' : 'Inscrivez-vous'}
          </button>
        </p>
      </form>
    </div>
  );
}
