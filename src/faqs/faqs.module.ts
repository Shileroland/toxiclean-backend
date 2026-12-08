import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Faq } from './faq.entity.js';
import {
  AdminFaqsController,
  PublicFaqsController,
} from './faqs.controller.js';
import { FaqsService } from './faqs.service.js';

/** Frequently asked questions: managed in the admin, shown on the website. */
@Module({
  imports: [TypeOrmModule.forFeature([Faq]), AuthModule],
  controllers: [AdminFaqsController, PublicFaqsController],
  providers: [FaqsService],
})
export class FaqsModule {}
