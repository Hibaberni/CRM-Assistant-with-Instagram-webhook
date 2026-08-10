import { Controller, Get, Post, Query, Req, Res, Logger } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { WebhookService } from './webhook.service';
import { Public } from '../../common/decorators/is-public.decorator';

@Controller('webhook')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);
  private readonly webhookService: WebhookService;

  constructor(webhookService: WebhookService) {
    this.webhookService = webhookService;
  }

  // ==== VÉRIFICATION META (GET) ====
  @Public()
  @Get('instagram')
  @ApiExcludeEndpoint()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: any,
  ) {
    this.logger.log(`Webhook verification: mode=${mode}`);
    if (this.webhookService.isVerified(mode, token)) {
      this.logger.log('✅ Webhook verified');
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  }

  // ==== RÉCEPTION DES MESSAGES (POST) ====
  @Public()
  @Post('instagram')
  @ApiExcludeEndpoint()
  async receive(@Req() req: any, @Res() res: any) {
    this.logger.log('📨 Received Instagram webhook event');
    const signature = req.headers['x-hub-signature-256'];
    try {
      const ok = await this.webhookService.handleInstagramEvent(req.body, signature, req.rawBody);
      if (!ok) return res.sendStatus(403); // signature invalide
    } catch (error) {
      // Erreur de traitement : on répond quand même 200 pour ne pas faire rejouer Meta
      this.logger.error('Webhook error:', error);
    }
    return res.status(200).send('EVENT_RECEIVED');
  }
}
