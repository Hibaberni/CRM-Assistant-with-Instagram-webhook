import { useState, useEffect } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export function useMyOrgs() {
  const user = useAuthStore(s => s.user);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [canFilter, setCanFilter] = useState(false);
  const [myManager, setMyManager] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    api.get('/organizations/my-orgs')
      .then(r => {
        setOrgs(r.data.orgs || []);
        setCanFilter(r.data.canFilter || false);
        setMyManager(r.data.myManager || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  return { orgs, canFilter, myManager, loading };
}
