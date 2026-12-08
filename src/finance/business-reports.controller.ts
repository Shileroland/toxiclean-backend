import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { countryParam } from '../admin/admin.controller.js';
import { AdminGuard } from '../auth/session.guard.js';
import { branchesOf } from '../catalog/inventory.service.js';
import {
  type BusinessFilters,
  BusinessReportsService,
} from './business-reports.service.js';
import { isPeriod } from './periods.js';

/** ?country=NG&branch=…&period=this_month; an unknown branch means all branches. */
function filters(
  country?: string,
  branch?: string,
  period?: string,
): BusinessFilters {
  const c = countryParam(country);
  return {
    country: c,
    branch: branch && branchesOf(c).includes(branch) ? branch : undefined,
    period: period && isPeriod(period) ? period : 'this_month',
  };
}

/** Reports: revenue, bookings, inventory and customers. */
@Controller('admin/reports')
@UseGuards(AdminGuard)
export class BusinessReportsController {
  constructor(private readonly reports: BusinessReportsService) {}

  @Get('revenue')
  revenue(
    @Query('country') country?: string,
    @Query('branch') branch?: string,
    @Query('period') period?: string,
  ) {
    return this.reports.revenue(filters(country, branch, period));
  }

  @Get('bookings')
  bookings(
    @Query('country') country?: string,
    @Query('branch') branch?: string,
    @Query('period') period?: string,
  ) {
    return this.reports.bookings(filters(country, branch, period));
  }

  @Get('inventory')
  inventory(
    @Query('country') country?: string,
    @Query('branch') branch?: string,
    @Query('period') period?: string,
  ) {
    return this.reports.inventory(filters(country, branch, period));
  }

  @Get('customers')
  customers(
    @Query('country') country?: string,
    @Query('period') period?: string,
  ) {
    return this.reports.customers(filters(country, undefined, period));
  }
}
