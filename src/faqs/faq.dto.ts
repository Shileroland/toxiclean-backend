import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  FAQ_PAGES,
  MAX_ANSWER_LENGTH,
  MAX_QUESTION_LENGTH,
} from './faq.entity.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Add FAQ and Edit FAQ: English required, French optional. */
export class FaqDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_QUESTION_LENGTH)
  question: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_ANSWER_LENGTH)
  answer: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_QUESTION_LENGTH)
  questionFr?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_ANSWER_LENGTH)
  answerFr?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one page to show it on.' })
  @ArrayUnique()
  @IsIn(FAQ_PAGES, { each: true })
  pages: (typeof FAQ_PAGES)[number][];

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

export class FaqMoveDto {
  @IsIn(['up', 'down'])
  direction: 'up' | 'down';
}
