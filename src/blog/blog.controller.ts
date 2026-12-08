import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AdminGuard, CurrentUser } from '../auth/session.guard.js';
import { MAX_PHOTO_BYTES } from '../bookings/photo-storage.js';
import type { User } from '../users/user.entity.js';
import { BlogPostDto, BlogVisibilityDto } from './blog-post.dto.js';
import {
  BLOG_CATEGORIES,
  BLOG_LANGUAGES,
  type BlogCategory,
  type BlogLanguage,
} from './blog-post.entity.js';
import { BlogService } from './blog.service.js';

const pageParam = (page?: string) =>
  Math.max(1, Math.min(10_000, Number.parseInt(page ?? '1', 10) || 1));

const isLanguage = (v?: string): v is BlogLanguage =>
  (BLOG_LANGUAGES as readonly string[]).includes(v ?? '');

@Controller('admin/blog')
@UseGuards(AdminGuard)
export class AdminBlogController {
  constructor(private readonly blog: BlogService) {}

  /** ?q=…&category=a,b&visibility=visible|hidden&page=1 */
  @Get('list')
  list(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('visibility') visibility?: string,
    @Query('page') page?: string,
  ) {
    return this.blog.page({
      q: q?.trim().slice(0, 100) || undefined,
      categories: (category ?? '')
        .split(',')
        .filter((v): v is BlogCategory =>
          (BLOG_CATEGORIES as readonly string[]).includes(v),
        ),
      published:
        visibility === 'visible'
          ? true
          : visibility === 'hidden'
            ? false
            : undefined,
      page: pageParam(page),
    });
  }

  /** Multipart `image` (PNG/JPG): returns { url } for the post or its content. */
  @Post('images')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PHOTO_BYTES, files: 1 },
    }),
  )
  uploadImage(@UploadedFile() image?: Express.Multer.File) {
    if (!image) throw new BadRequestException('Choose an image.');
    return this.blog.uploadImage(image);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.blog.get(id);
  }

  @Post()
  create(@Body() dto: BlogPostDto, @CurrentUser() user: User) {
    return this.blog.create(dto, user.fullName);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: BlogPostDto) {
    return this.blog.update(id, dto);
  }

  /** Publish or unpublish: { published: boolean }. */
  @Patch(':id/visibility')
  setVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BlogVisibilityDto,
  ) {
    return this.blog.setVisibility(id, dto.published);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.blog.remove(id);
  }
}

/** Public: published posts per language, and article images. */
@Controller('blog')
export class PublicBlogController {
  constructor(private readonly blog: BlogService) {}

  @Get()
  list(@Query('lang') lang?: string) {
    return this.blog.published(isLanguage(lang) ? lang : 'en');
  }

  @Get('posts/:lang/:slug')
  post(@Param('lang') lang: string, @Param('slug') slug: string) {
    if (!isLanguage(lang) || !/^[a-z0-9-]{1,120}$/.test(slug)) {
      throw new NotFoundException('Blog post not found.');
    }
    return this.blog.publishedPost(lang, slug);
  }

  @Get('images/:fileName')
  @Header('Cache-Control', 'public, max-age=86400')
  async image(@Param('fileName') fileName: string) {
    if (!/^[\w-]+\.(png|jpg)$/.test(fileName)) {
      throw new NotFoundException('Image not found.');
    }
    const { stream, mimeType } = await this.blog.openImage(fileName);
    return new StreamableFile(stream as never, {
      type: mimeType,
      disposition: 'inline',
    });
  }
}
