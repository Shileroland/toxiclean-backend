import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import {
  AdminBlogController,
  PublicBlogController,
} from './blog.controller.js';
import { BlogPost } from './blog-post.entity.js';
import { BlogService } from './blog.service.js';

/** The website's blog: written in the admin, one post per language. */
@Module({
  imports: [TypeOrmModule.forFeature([BlogPost]), AuthModule],
  controllers: [AdminBlogController, PublicBlogController],
  providers: [BlogService],
})
export class BlogModule {}
