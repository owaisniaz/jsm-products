import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './auth.controller.js';
import { AuthSessionService } from './auth-session.service.js';
import { AuthService } from './auth.service.js';
import { AuthSecurityModule } from './auth-security.module.js';
import { IamModule } from '../modules/iam/iam.module.js';
import { OrganizationModule } from '../modules/organization/organization.module.js';
import { MediaModule } from '../modules/media/media.module.js';
import { HrModule } from '../modules/hr/hr.module.js';
import { IdentityContextService } from './identity-context.service.js';
import { ContextsController } from './contexts.controller.js';
import { ContextsService } from './contexts.service.js';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    AuthSecurityModule,
    UserModule,
    IamModule,
    OrganizationModule,
    MediaModule,
    HrModule,
  ],
  controllers: [AuthController, ContextsController],
  providers: [
    AuthService,
    AuthSessionService,
    IdentityContextService,
    ContextsService,
  ],
  exports: [AuthSecurityModule],
})
export class AuthModule {}
