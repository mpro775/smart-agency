import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';
import { projectLinkTypes, type ProjectLinkType } from '../project-links';

// Read original primitives before the global implicit conversion can coerce strings to booleans/numbers.
function Original() {
  return Transform(
    ({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
      const raw = obj[key];
      return typeof raw === 'string' ? raw.trim() : raw;
    },
  );
}

export class ProjectLinkDto {
  @ApiProperty({ enum: projectLinkTypes })
  @Original()
  @IsIn(projectLinkTypes)
  type: ProjectLinkType;

  @ApiProperty()
  @Original()
  @IsString()
  @IsNotEmpty({ message: 'Arabic link label is required' })
  @Matches(/^[^<>]+$/, { message: 'Use plain text for the Arabic link label' })
  label: string;

  @ApiPropertyOptional()
  @Original()
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/^[^<>]*$/, { message: 'Use plain text for the English link label' })
  labelEn?: string;

  @ApiProperty()
  @Original()
  @IsString()
  @Matches(/^https?:\/\/[^\s<>\\]+$/i, {
    message: 'Enter a complete HTTP or HTTPS URL',
  })
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      disallow_auth: true,
    },
    { message: 'Invalid project link URL' },
  )
  url: string;

  @ApiPropertyOptional({ default: true })
  @Original()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ minimum: 0 })
  @Original()
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(0)
  order?: number;
}
