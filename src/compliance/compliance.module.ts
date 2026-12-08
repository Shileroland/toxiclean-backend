import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Product } from '../catalog/catalog.entity.js';
import {
  AdminLicensesController,
  AdminMsdsController,
} from './compliance.controller.js';
import { CompanyLicense } from './license.entity.js';
import { LicensesService } from './licenses.service.js';
import { MsdsDocument } from './msds.entity.js';
import { MsdsService } from './msds.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([MsdsDocument, Product, CompanyLicense]),
    AuthModule,
  ],
  controllers: [AdminMsdsController, AdminLicensesController],
  providers: [MsdsService, LicensesService],
})
export class ComplianceModule {}
