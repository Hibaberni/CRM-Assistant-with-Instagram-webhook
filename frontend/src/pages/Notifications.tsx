import { useState, useEffect } from 'react';
import { Bell, MessageSquare, UserCheck, AlertCircle, Clock, Bot } from 'lucide-react';
import api from '../lib/api';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const actionIcons: Record<string, any> = {
  MESSAGE_RECEIVED: MessageSquare,
  AI_RESPONSE: Bot,
  AI_NEEDS_HUMAN: AlertCircle,
  CONVERSATION_ASSIGNED: UserCheck,
  STATUS_CHANGED: Clock,
};

const actionColors: Record<string, string> = {
  MESSAGE_RECEIVED: 'bg-blue-100 text-blue-700',
  AI_RESPONSE: 'bg-purple-100 text-purple-700',
  AI_NEEDS_HUMAN: 'bg-orange-100 text-orange-700',
  CONVERSATION_ASSIGNED: 'bg-green-100 text-green-700',
  STATUS_CHANGED: 'bg-gray-100 text-gray-700',
};

export default function Notifications() {
  const [logs, setLogs] = useState<any[]>([]);
  const navigate = useNavigate();

  const user = useAuthStore(s => s.user);
  const orgId = user?.organizationId || localStorage.getItem('orgId');

  useEffect(() => {
    if (!orgId) return;
    api.get(`/notifications?orgId=${orgId}`).then(r => setLogs(r.data || [])).catch((e: any) => {
      console.error('Erreur chargement notifications:', e);
    });
  }, [orgId]);

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
        <Bell className="w-6 h-6" /> Historique des actions
      </h2>
      <div className="space-y-2">
        {logs.map((log: any) => {
          const Icon = actionIcons[log.action] || Bell;
          const color = actionColors[log.action] || 'bg-gray-100';
          return (
            <div key={log.id} className="bg-white rounded-xl border shadow-sm p-4 flex items-start gap-3 hover:shadow-md transition cursor-pointer" onClick={() => log.conversationId && navigate(`/inbox`)}>
              <div className={`w-10 h-10 rounded-full ${color} flex items-center justify-center flex-shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">{log.action.replace(/_/g, ' ')}</p>
                <p className="text-xs text-gray-500">{log.conversation?.customerName ? `Client: ${log.conversation.customerName}` : ''} {log.user?.name ? `par ${log.user.name}` : ''}</p>
                <p className="text-xs text-gray-400 mt-1">{new Date(log.createdAt).toLocaleString()}</p>
              </div>
            </div>
          );
        })}
        {logs.length === 0 && <p className="text-gray-400 text-center py-8">Aucune action pour le moment</p>}
      </div>
    </div>
  );
}
