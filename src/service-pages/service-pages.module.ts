import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import {
  AdminServicePagesController,
  PublicServicePagesController,
} from './service-pages.controller.js';
import { ServicePage } from './service-page.entity.js';
import { ServicePagesService } from './service-pages.service.js';

/** The website's service pages: written in the admin, one page per language. */
@Module({
  imports: [TypeOrmModule.forFeature([ServicePage]), AuthModule],
  controllers: [AdminServicePagesController, PublicServicePagesController],
  providers: [ServicePagesService],
})
export class ServicePagesModule {}
