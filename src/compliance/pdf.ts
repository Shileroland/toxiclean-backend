import { BadRequestException } from '@nestjs/common';
import { storeCatalogFile, type Upload } from '../catalog/file-storage.js';
import type { StorageService } from '../storage/storage.service.js';

/** Compliance documents are PDFs; the client's MIME type isn't trusted. */
export function storePdf(
  file: Upload,
  storage: StorageService,
  folder: 'msds' | 'licenses',
  noun: string,
) {
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new BadRequestException(`The ${noun} must be a PDF file.`);
  }
  return storeCatalogFile(file, storage, folder, { noun });
}
