import { io } from 'socket.io-client';

export const createSocket = (organizationId: string) => {
  return io('/', { query: { organizationId }, transports: ['websocket', 'polling'] });
};
