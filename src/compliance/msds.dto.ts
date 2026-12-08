import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MSDS_LANGUAGES } from './msds.entity.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const emptyToNull = ({ value }: { value: unknown }) =>
  value === '' ? null : value;
/** Multipart sends one value per field, so a single id arrives as a string. */
const toList = ({ value }: { value: unknown }) =>
  value === undefined || value === ''
    ? []
    : Array.isArray(value)
      ? value
      : [value];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_LINKED_PRODUCTS = 50;

/** Fields both Upload MSDS and Replace Document send. */
class MsdsRevisionDto {
  @IsIn(MSDS_LANGUAGES, { message: 'Choose the document language.' })
  language: (typeof MSDS_LANGUAGES)[number];

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(DATE, { message: 'Enter a valid revision date.' })
  revisionDate?: string | null;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'Keep the version under 20 characters.' })
  version?: string;
}

/** Upload MSDS (multipart, with the `document` file). */
export class MsdsDto extends MsdsRevisionDto {
  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Enter the document name.' })
  @MaxLength(150)
  name: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  regulatorReference?: string;

  @Transform(toList)
  @IsArray()
  @ArrayMaxSize(MAX_LINKED_PRODUCTS)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  productIds: string[];
}

/** Replace Document (multipart, with the new `document` file). */
export class MsdsReplaceDto extends MsdsRevisionDto {}

/** Linked Chemical Products, changed from the details panel. */
export class MsdsProductsDto {
  @IsArray()
  @ArrayMaxSize(MAX_LINKED_PRODUCTS)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  productIds: string[];
}
