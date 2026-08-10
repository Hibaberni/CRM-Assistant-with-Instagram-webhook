import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/is-public.decorator';

@Public() // page publique
@Controller()
export class PrivacyController {
  @Get('privacy')
  getPrivacy() {
    return '<!DOCTYPE html><html><head><title>Politique de confidentialité</title></head><body><h1>Politique de confidentialité</h1><p>Cette application traite les données conformément au RGPD. Les données collectées via Instagram sont utilisées uniquement pour répondre aux messages des clients.</p></body></html>';
  }
}
