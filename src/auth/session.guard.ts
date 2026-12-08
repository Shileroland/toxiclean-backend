import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { isAdmin, type User } from '../users/user.entity.js';
import { allows } from '../staff/permissions.js';
import { AuthService } from './auth.service.js';

type AuthedRequest = Request & { user?: User; sessionToken?: string };

export function bearerToken(request: Request) {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  return scheme === 'Bearer' && token ? token : null;
}

/** Requires `Authorization: Bearer <session token>`; attaches the user to the request. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(protected readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(request);
    const user = token ? await this.auth.getSessionUser(token) : null;
    if (!user || !token) throw new UnauthorizedException();
    request.user = user;
    request.sessionToken = token;
    return true;
  }
}

/** Like `SessionGuard`, but only lets staff through, and only where their role allows. */
@Injectable()
export class AdminGuard extends SessionGuard {
  async canActivate(context: ExecutionContext) {
    await super.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const { user } = request;
    if (!user || !isAdmin(user.role)) throw new ForbiddenException();
    const permissions = await this.auth.staffPermissions(user);
    if (permissions === 'all') return true;
    const path = (request.path ?? '').replace(/^.*?\/admin\//, '');
    if (!allows(permissions, request.method, path)) {
      throw new ForbiddenException(
        "Your role doesn't give you access to this. Ask an administrator.",
      );
    }
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthedRequest>().user,
);

export const SessionToken = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthedRequest>().sessionToken,
);

/** Attaches the user when a valid session is sent, but never rejects the request. */
@Injectable()
export class OptionalSessionGuard implements CanActivate {
  constructor(protected readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(request);
    const user = token ? await this.auth.getSessionUser(token) : null;
    if (user && token) {
      request.user = user;
      request.sessionToken = token;
    }
    return true;
  }
}
