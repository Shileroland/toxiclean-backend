import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard, CurrentUser } from '../auth/session.guard.js';
import type { User } from '../users/user.entity.js';
import { ReportScheduleDto } from './report-schedule.dto.js';
import {
  BUSINESS_REPORT_TYPES,
  FINANCE_REPORT_TYPES,
} from './report-schedule.entity.js';
import { ReportSchedulesService } from './report-schedules.service.js';

@Controller('admin/finance/report-schedules')
@UseGuards(AdminGuard)
export class ReportSchedulesController {
  constructor(private readonly schedules: ReportSchedulesService) {}

  @Get()
  list() {
    return this.schedules.list(FINANCE_REPORT_TYPES);
  }

  /** Admins who can be sent reports. */
  @Get('recipients')
  recipients() {
    return this.schedules.recipients();
  }

  @Post()
  create(@Body() dto: ReportScheduleDto, @CurrentUser() user: User) {
    return this.schedules.create(dto, user.fullName, FINANCE_REPORT_TYPES);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.schedules.remove(id, FINANCE_REPORT_TYPES);
  }
}

/** Schedule Email Report on the general Reports page (its own permission). */
@Controller('admin/reports/schedules')
@UseGuards(AdminGuard)
export class BusinessReportSchedulesController {
  constructor(private readonly schedules: ReportSchedulesService) {}

  @Get()
  list() {
    return this.schedules.list(BUSINESS_REPORT_TYPES);
  }

  @Get('recipients')
  recipients() {
    return this.schedules.recipients();
  }

  @Post()
  create(@Body() dto: ReportScheduleDto, @CurrentUser() user: User) {
    return this.schedules.create(dto, user.fullName, BUSINESS_REPORT_TYPES);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.schedules.remove(id, BUSINESS_REPORT_TYPES);
  }
}
