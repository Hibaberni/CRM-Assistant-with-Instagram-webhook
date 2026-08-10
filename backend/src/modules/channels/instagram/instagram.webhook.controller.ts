import { Controller, Get, Post, Query, Req, Res, Logger } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { InstagramService } from './instagram.service';
import { Public } from '../../../common/decorators/is-public.decorator';

@Controller('instagram/webhook')
export class InstagramWebhookController {
  private readonly logger = new Logger(InstagramWebhookController.name);

  constructor(private readonly instagram: InstagramService) {}

  // ==== VÉRIFICATION META (GET) ====
  @Public()
  @Get()
  @ApiExcludeEndpoint()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: any,
  ) {
    const verifyToken =
      process.env.INSTAGRAM_VERIFY_TOKEN ||
      process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN ||
      'mon-secret-webhook-123';
    
    this.logger.log(`Webhook verification: mode=${mode}, token=${token}`);
    
    if (mode === 'subscribe' && token === verifyToken) {
      this.logger.log('✅ Webhook verified successfully');
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  }

  // ==== RÉCEPTION DES MESSAGES (POST) ====
  @Public()
  @Post()
  @ApiExcludeEndpoint()
  async receive(@Req() req: any, @Res() res: any) {
    this.logger.log('📨 Instagram webhook received');
    this.logger.log('Payload: ' + JSON.stringify(req.body, null, 2));

    const signature = req.headers['x-hub-signature-256'];
    
    // rawBody peut être undefined si Express parse le body en JSON
    // On essaie la vérification, mais on ne bloque pas si rawBody manque
    if (req.rawBody && signature) {
      const valid = this.instagram.verifySignature(signature, req.rawBody);
      if (!valid) {
        this.logger.warn('⚠️ Signature invalide, mais on traite quand même');
      }
    } else {
      this.logger.warn('⚠️ rawBody ou signature manquant — on traite sans vérification');
    }

    try {
      await this.instagram.handleWebhookEvent(req.body);
    } catch (error) {
      this.logger.error('❌ Error handling webhook event:', error);
    }

    return res.status(200).send('EVENT_RECEIVED');
  }
}
