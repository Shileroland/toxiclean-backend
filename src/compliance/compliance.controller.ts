import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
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
import { MsdsDto, MsdsProductsDto, MsdsReplaceDto } from './msds.dto.js';
import { MSDS_LANGUAGES, type MsdsLanguage } from './msds.entity.js';
import { MsdsService } from './msds.service.js';
import { LicenseDto } from './license.dto.js';
import {
  LICENSE_STATUSES,
  LicensesService,
  type LicenseStatus,
} from './licenses.service.js';

const pageParam = (page?: string) =>
  Math.max(1, Math.min(10_000, Number.parseInt(page ?? '1', 10) || 1));

const listParam = (v?: string) =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);

const UUID = /^[0-9a-f-]{36}$/i;

const oneFile = FileInterceptor('document', {
  storage: memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 70 },
});

/** MSDS Document Library (Compliance). */
@Controller('admin/msds')
@UseGuards(AdminGuard)
export class AdminMsdsController {
  constructor(private readonly msds: MsdsService) {}

  /** ?q=…&product=<id>,<id>&language=en,fr&page=1 */
  @Get()
  list(
    @Query('q') q?: string,
    @Query('product') product?: string,
    @Query('language') language?: string,
    @Query('page') page?: string,
  ) {
    return this.msds.page({
      q: q?.trim().slice(0, 100) || undefined,
      productIds: listParam(product).filter((id) => UUID.test(id)),
      languages: listParam(language).filter((l): l is MsdsLanguage =>
        (MSDS_LANGUAGES as readonly string[]).includes(l),
      ),
      page: pageParam(page),
    });
  }

  /** Every document, for the product form's MSDS picker. */
  @Get('options')
  options() {
    return this.msds.options();
  }

  /** Chemical products to link and filter by. */
  @Get('products')
  products() {
    return this.msds.productOptions();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.msds.get(id);
  }

  /** Multipart: the fields, `productIds` (repeated) and the PDF `document`. */
  @Post()
  @UseInterceptors(oneFile)
  create(
    @Body() dto: MsdsDto,
    @CurrentUser() user: User,
    @UploadedFile() document?: Express.Multer.File,
  ) {
    return this.msds.create(dto, document, user.fullName);
  }

  /** Multipart: the new revision's fields and PDF `document`. */
  @Post(':id/replace')
  @HttpCode(200)
  @UseInterceptors(oneFile)
  replace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MsdsReplaceDto,
    @UploadedFile() document?: Express.Multer.File,
  ) {
    return this.msds.replace(id, dto, document);
  }

  @Put(':id/products')
  setProducts(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MsdsProductsDto,
  ) {
    return this.msds.setProducts(id, dto.productIds);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.msds.remove(id);
  }

  @Get(':id/document')
  async document(@Param('id', ParseUUIDPipe) id: string) {
    const { file, stream } = await this.msds.open(id);
    return new StreamableFile(stream as never, {
      type: file.mimeType,
      length: file.size,
      disposition: 'inline',
    });
  }
}

/** Company Licenses (Compliance), per country. */
@Controller('admin/licenses')
@UseGuards(AdminGuard)
export class AdminLicensesController {
  constructor(private readonly licenses: LicensesService) {}

  /** ?country=NG&q=…&status=active,expiring,expired&page=1 */
  @Get()
  list(
    @Query('country') country?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
  ) {
    return this.licenses.page({
      country: country === 'BJ' ? 'BJ' : 'NG',
      q: q?.trim().slice(0, 100) || undefined,
      statuses: listParam(status).filter((s): s is LicenseStatus =>
        (LICENSE_STATUSES as readonly string[]).includes(s),
      ),
      page: pageParam(page),
    });
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.licenses.get(id);
  }

  /** Multipart: the fields and an optional PDF `document`. */
  @Post()
  @UseInterceptors(oneFile)
  create(
    @Body() dto: LicenseDto,
    @CurrentUser() user: User,
    @UploadedFile() document?: Express.Multer.File,
  ) {
    return this.licenses.create(dto, document, user.fullName);
  }

  /** Multipart: the fields, and a new `document` or `removeDocument=true`. */
  @Put(':id')
  @UseInterceptors(oneFile)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LicenseDto,
    @UploadedFile() document?: Express.Multer.File,
  ) {
    return this.licenses.update(id, dto, document);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.licenses.remove(id);
  }

  @Get(':id/document')
  async document(@Param('id', ParseUUIDPipe) id: string) {
    const { file, stream } = await this.licenses.open(id);
    return new StreamableFile(stream as never, {
      type: file.mimeType,
      length: file.size,
      disposition: 'inline',
    });
  }
}
