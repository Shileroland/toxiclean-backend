import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { FINANCE_COUNTRIES } from './finance.entity.js';
import {
  MAX_RECIPIENTS,
  REPORT_FORMATS,
  REPORT_FREQUENCIES,
  REPORT_TYPES,
} from './report-schedule.entity.js';

/** Schedule Email Report. */
export class ReportScheduleDto {
  @IsIn(REPORT_TYPES, { message: 'Choose a report.' })
  reportType: (typeof REPORT_TYPES)[number];

  @IsIn(FINANCE_COUNTRIES, { message: 'Choose a country.' })
  country: (typeof FINANCE_COUNTRIES)[number];

  /** Empty for all branches; checked against the country's branches. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  branch?: string;

  @IsIn(REPORT_FREQUENCIES, { message: 'Choose how often to send it.' })
  frequency: (typeof REPORT_FREQUENCIES)[number];

  /** Weekly: 0–6 (Sunday first). Monthly: 1–28. */
  @ValidateIf((o: ReportScheduleDto) => o.frequency !== 'daily')
  @IsInt({ message: 'Choose the delivery day.' })
  @Min(0)
  @Max(28)
  day?: number;

  @Matches(/^([01]\d|2[0-3]):(00|30)$/, {
    message: 'Choose the delivery time.',
  })
  time: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one recipient.' })
  @ArrayMaxSize(MAX_RECIPIENTS)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  recipientIds: string[];

  @IsIn(REPORT_FORMATS, { message: 'Choose a file format.' })
  format: (typeof REPORT_FORMATS)[number];
}
