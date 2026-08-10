import { Injectable } from '@nestjs/common';
import { InstagramService } from '../channels/instagram/instagram.service';

@Injectable()
export class WebhookService {
  constructor(private readonly instagram: InstagramService) {}

  /**
   * Vérifie le token de vérification envoyé par Meta lors du GET de validation.
   * Accepte INSTAGRAM_VERIFY_TOKEN (tutoriel) ET INSTAGRAM_WEBHOOK_VERIFY_TOKEN (historique).
   */
  isVerified(mode: string, token: string): boolean {
    if (mode !== 'subscribe') return false;
    const expected =
      process.env.INSTAGRAM_VERIFY_TOKEN ||
      process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN ||
      'mon-secret-webhook-123';
    return token === expected;
  }

  /**
   * Traite un événement Instagram reçu (POST) :
   * 1. Vérifie la signature HMAC-SHA256 (x-hub-signature-256) — sinon on refuse.
   * 2. Délègue au InstagramService existant : création conversation + réponse IA + socket.
   * Retourne false si la signature est invalide.
   */
  async handleInstagramEvent(body: any, signature: string, rawBody: Buffer): Promise<boolean> {
    if (!this.instagram.verifySignature(signature, rawBody)) return false;
    await this.instagram.handleWebhookEvent(body);
    return true;
  }
}
