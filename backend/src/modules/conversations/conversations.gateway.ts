import {
  WebSocketGateway, WebSocketServer, SubscribeMessage, OnGatewayConnection, OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
export class ConversationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  handleConnection(client: Socket) {
    const orgId = client.handshake.query.organizationId as string;
    if (orgId) {
      client.join(`org:${orgId}`);
      console.log(`Client connected to org:${orgId}`);
    }
  }

  handleDisconnect(client: Socket) {
    console.log('Client disconnected:', client.id);
  }

  emitNewMessage(orgId: string, data: any) {
    this.server.to(`org:${orgId}`).emit('new_message', data);
  }

  emitConversationUpdated(orgId: string, data: any) {
    this.server.to(`org:${orgId}`).emit('conversation:updated', data);
  }

  emitAiNeedsHuman(orgId: string, data: any) {
    this.server.to(`org:${orgId}`).emit('ai:needs_human', data);
  }
}
