import { Controller, Get, Post, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ChannelsService } from './channels.service';

@ApiTags('Channels')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('channels')
export class ChannelsController {
  constructor(private channels: ChannelsService) {}
  @Get() findAll(@Query('organizationId') orgId: string) { return this.channels.findAll(orgId); }
  @Post() create(@Body() body: { platform: string; accountId: string; token?: string; organizationId: string }) {
    return this.channels.create(body);
  }
  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.channels.delete(id);
  }
}
