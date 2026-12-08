import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/session.guard.js';
import { FaqDto, FaqMoveDto } from './faq.dto.js';
import { FAQ_PAGES, type FaqPage } from './faq.entity.js';
import { FaqsService } from './faqs.service.js';

const pageParam = (page?: string) =>
  Math.max(1, Math.min(10_000, Number.parseInt(page ?? '1', 10) || 1));

const isFaqPage = (v: string): v is FaqPage =>
  (FAQ_PAGES as readonly string[]).includes(v);

@Controller('admin/faqs')
@UseGuards(AdminGuard)
export class AdminFaqsController {
  constructor(private readonly faqs: FaqsService) {}

  /** ?q=…&on=home,services&visibility=visible|hidden&page=1 */
  @Get('list')
  list(
    @Query('q') q?: string,
    @Query('on') on?: string,
    @Query('visibility') visibility?: string,
    @Query('page') page?: string,
  ) {
    return this.faqs.page({
      q: q?.trim().slice(0, 100) || undefined,
      pages: (on ?? '').split(',').filter(isFaqPage),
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
    return this.faqs.get(id);
  }

  @Post()
  create(@Body() dto: FaqDto) {
    return this.faqs.create(dto);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: FaqDto) {
    return this.faqs.update(id, dto);
  }

  /** One place earlier or later in the display order: { direction: 'up' | 'down' }. */
  @Post(':id/move')
  @HttpCode(200)
  move(@Param('id', ParseUUIDPipe) id: string, @Body() dto: FaqMoveDto) {
    return this.faqs.move(id, dto.direction);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.faqs.remove(id);
  }
}

/** Public: a page's published FAQs (?on=home|services|products). */
@Controller('faqs')
export class PublicFaqsController {
  constructor(private readonly faqs: FaqsService) {}

  @Get()
  list(@Query('on') on?: string) {
    if (!on || !isFaqPage(on)) throw new NotFoundException();
    return this.faqs.published(on);
  }
}
