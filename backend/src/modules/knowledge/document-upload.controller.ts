import { Controller, Post, UploadedFile, UseInterceptors, UseGuards, Body } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { KnowledgeService } from '../ai/knowledge.service';
@ApiTags('Knowledge')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('knowledge')
export class DocumentUploadController {
  constructor(private knowledge: KnowledgeService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File, @Body('organizationId') orgId: string, @Body('category') category?: string) {
    if (!file || !file.buffer) {
      throw new Error('Fichier manquant ou corrompu');
    }
    const text = file.mimetype === 'application/pdf'
      ? `[PDF importé: ${file.originalname} - ${file.size} bytes]`
      : file.buffer.toString('utf-8').replace(/\0/g, '');
    await this.knowledge.addDocument(orgId, file.originalname, text, category || 'AUTRE');
    return { success: true, fileName: file.originalname, textLength: text.length };
  }
}
