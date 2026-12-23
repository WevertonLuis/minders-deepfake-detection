import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsString, IsUrl } from 'class-validator';
import { loadConfig } from '../config/configuration';
import { AuthenticatedUser, CurrentUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { VerificationsService } from './verifications.service';

const uploadLimits = loadConfig().storage.maxUploadBytes;

class LinkDto {
  @IsString()
  @IsUrl({ require_protocol: true }, { message: 'Informe um link completo, começando com http ou https.' })
  url!: string;
}

@Controller('verifications')
@UseGuards(JwtAuthGuard)
export class VerificationsController {
  constructor(private readonly verifications: VerificationsService) {}

  /** Cota do dia — precisa vir antes de :id para não ser capturada pela rota dinâmica. */
  @Get('quota')
  quota(@CurrentUser() user: AuthenticatedUser) {
    return this.verifications.quota(user.id);
  }

  @Post()
  @HttpCode(202)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: uploadLimits },
      fileFilter: (_req, file, callback) => {
        const ok = /^(video|audio)\//.test(file.mimetype) || file.mimetype === 'application/octet-stream';
        callback(ok ? null : new BadRequestException('Envie um arquivo de vídeo ou áudio.'), ok);
      },
    }),
  )
  async upload(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Nenhum arquivo recebido no campo "file".');
    const created = await this.verifications.createFromUpload(user.id, {
      originalname: file.originalname,
      mimetype: file.mimetype,
      buffer: file.buffer,
    });
    return { ...created, pollUrl: `/verifications/${created.id}` };
  }

  @Post('link')
  @HttpCode(202)
  async fromLink(@CurrentUser() user: AuthenticatedUser, @Body() dto: LinkDto) {
    const created = await this.verifications.createFromLink(user.id, dto.url);
    return { ...created, pollUrl: `/verifications/${created.id}` };
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.verifications.list(user.id, Number(limit) || 30, Number(offset) || 0);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.verifications.findOne(user.id, id);
  }
}
