import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { USER_COUNTRIES } from '../users/user.entity.js';
import { PERMISSIONS } from './permissions.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Add User / Edit User. */
export class StaffDto {
  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Enter the full name.' })
  @MaxLength(120)
  fullName: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @MaxLength(254)
  email: string;

  /** Optional; E.164 when given. */
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/[\s-]/g, '') : value,
  )
  @IsString()
  @ValidateIf((o: StaffDto) => o.phone !== '')
  @Matches(/^\+\d{7,15}$/, {
    message: 'Enter the phone number with its country code, e.g. +234…',
  })
  phone: string;

  @IsUUID('4', { message: 'Choose a role.' })
  roleId: string;

  @IsIn(USER_COUNTRIES, { message: 'Choose a country.' })
  country: (typeof USER_COUNTRIES)[number];

  /** Checked against the country's branches. */
  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one branch.' })
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  branches: string[];
}

export class StaffActiveDto {
  @IsBoolean()
  active: boolean;
}

/** Add Role / Edit Role. */
export class RoleDto {
  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Enter the role name.' })
  @MaxLength(60, { message: 'Keep the role name under 60 characters.' })
  name: string;

  @Transform(trim)
  @IsString()
  @MaxLength(200, { message: 'Keep the description under 200 characters.' })
  description: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one permission.' })
  @ArrayUnique()
  @IsIn(PERMISSIONS, { each: true })
  permissions: string[];
}
