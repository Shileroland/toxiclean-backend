import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard, CurrentUser } from '../auth/session.guard.js';
import type { User } from '../users/user.entity.js';
import {
  ServicePageDto,
  ServicePageVisibilityDto,
} from './service-page.dto.js';
import {
  SERVICE_CATEGORIES,
  SERVICE_LANGUAGES,
  type ServiceCategory,
  type ServiceLanguage,
} from './service-page.entity.js';
import { ServicePagesService } from './service-pages.service.js';

const pageParam = (page?: string) =>
  Math.max(1, Math.min(10_000, Number.parseInt(page ?? '1', 10) || 1));

const isLanguage = (v?: string): v is ServiceLanguage =>
  (SERVICE_LANGUAGES as readonly string[]).includes(v ?? '');

@Controller('admin/service-pages')
@UseGuards(AdminGuard)
export class AdminServicePagesController {
  constructor(private readonly pages: ServicePagesService) {}

  /** ?q=…&category=a,b&visibility=visible|hidden&page=1 */
  @Get('list')
  list(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('visibility') visibility?: string,
    @Query('page') page?: string,
  ) {
    return this.pages.page({
      q: q?.trim().slice(0, 100) || undefined,
      categories: (category ?? '')
        .split(',')
        .filter((v): v is ServiceCategory =>
          (SERVICE_CATEGORIES as readonly string[]).includes(v),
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

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.get(id);
  }

  @Post()
  create(@Body() dto: ServicePageDto, @CurrentUser() user: User) {
    return this.pages.create(dto, user.fullName);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ServicePageDto) {
    return this.pages.update(id, dto);
  }

  /** Publish or unpublish: { published: boolean }. */
  @Patch(':id/visibility')
  setVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ServicePageVisibilityDto,
  ) {
    return this.pages.setVisibility(id, dto.published);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.remove(id);
  }
}

/** Public: published service pages per language. */
@Controller('service-pages')
export class PublicServicePagesController {
  constructor(private readonly pages: ServicePagesService) {}

  @Get()
  list(@Query('lang') lang?: string) {
    return this.pages.published(isLanguage(lang) ? lang : 'en');
  }

  @Get('posts/:lang/:slug')
  post(@Param('lang') lang: string, @Param('slug') slug: string) {
    if (!isLanguage(lang) || !/^[a-z0-9-]{1,120}$/.test(slug)) {
      throw new NotFoundException('Service page not found.');
    }
    return this.pages.publishedPost(lang, slug);
  }
}
