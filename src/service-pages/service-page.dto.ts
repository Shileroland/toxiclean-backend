import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { IMAGE_PATH } from '../blog/blog-html.js';
import {
  SERVICE_CATEGORIES,
  SERVICE_LANGUAGES,
  MAX_CONTENT_LENGTH,
  MAX_META_DESCRIPTION_LENGTH,
  MAX_META_TITLE_LENGTH,
  MAX_SLUG_LENGTH,
  MAX_SUMMARY_LENGTH,
  MAX_TITLE_LENGTH,
} from './service-page.entity.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Add and Edit Service Page. `published` true publishes it; false keeps or makes it a draft. */
export class ServicePageDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Enter the page title.' })
  @MaxLength(MAX_TITLE_LENGTH)
  title: string;

  @IsIn(SERVICE_CATEGORIES, { message: 'Choose a category.' })
  category: (typeof SERVICE_CATEGORIES)[number];

  @IsIn(SERVICE_LANGUAGES)
  language: (typeof SERVICE_LANGUAGES)[number];

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Enter the short description.' })
  @MaxLength(MAX_SUMMARY_LENGTH)
  summary: string;

  @IsString()
  @MaxLength(MAX_CONTENT_LENGTH)
  content: string;

  @IsOptional()
  @IsString()
  @Matches(new RegExp(`^$|${IMAGE_PATH.source}`), {
    message: 'Upload the featured image again.',
  })
  image?: string;

  @Transform(trim)
  @IsString()
  @MaxLength(MAX_SLUG_LENGTH)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'The URL slug may only use lowercase letters, numbers and single hyphens.',
  })
  slug: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_META_TITLE_LENGTH)
  metaTitle?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_META_DESCRIPTION_LENGTH)
  metaDescription?: string;

  @IsBoolean()
  published: boolean;
}

export class ServicePageVisibilityDto {
  @IsBoolean()
  published: boolean;
}
