import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createParamDecorator } from '@nestjs/common';
import { Request } from 'express';
import { AppConfig, CONFIG } from '../config/configuration';

export interface AuthenticatedUser {
  id: string;
  email: string;
  plan: 'free' | 'premium';
}

export interface RequestWithUser extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const header = request.headers.authorization;

    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Envie o token de acesso no cabeçalho Authorization.');
    }

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string; plan: 'free' | 'premium' }>(
        header.slice(7),
        { secret: this.config.jwt.accessSecret },
      );
      request.user = { id: payload.sub, email: payload.email, plan: payload.plan };
      return true;
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado.');
    }
  }
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthenticatedUser => {
  const request = context.switchToHttp().getRequest<RequestWithUser>();
  if (!request.user) throw new UnauthorizedException();
  return request.user;
});
