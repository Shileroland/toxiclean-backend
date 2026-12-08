import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { LICENSE_COUNTRIES } from './license.entity.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Add License / Edit License (multipart, with an optional PDF `document`). */
export class LicenseDto {
  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Enter the license name.' })
  @MaxLength(150)
  name: string;

  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Enter the license number.' })
  @MaxLength(60)
  number: string;

  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Enter the issuing authority.' })
  @MaxLength(150)
  issuingAuthority: string;

  @IsIn(LICENSE_COUNTRIES, { message: 'Choose a country.' })
  country: (typeof LICENSE_COUNTRIES)[number];

  @Matches(DATE, { message: 'Enter the issue date.' })
  issueDate: string;

  @Matches(DATE, { message: 'Enter the expiry date.' })
  expiryDate: string;

  /** Edit only: drop the current document without uploading another. */
  @Transform(({ value }) => value === true || value === 'true')
  @IsOptional()
  @IsBoolean()
  removeDocument?: boolean;
}
