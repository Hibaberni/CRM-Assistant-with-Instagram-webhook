import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { MessagesService } from './messages.service';

@ApiTags('Messages')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('messages')
export class MessagesController {
  constructor(private msg: MessagesService) {}
  @Post() send(@Body() body: { content: string; role: string; type: string; conversationId: string }) { return this.msg.send(body); }
  @Get(':conversationId') findByConversation(@Param('conversationId') id: string) { return this.msg.findByConversation(id); }
}
