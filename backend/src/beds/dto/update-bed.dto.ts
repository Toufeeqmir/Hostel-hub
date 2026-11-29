import { PartialType } from '@nestjs/mapped-types';
import { IsEnum, IsOptional } from 'class-validator';
import { BedStatus } from '../../generated/prisma/client.js';
import { CreateBedDto } from './create-bed.dto.js';

export class UpdateBedDto extends PartialType(CreateBedDto) {
  @IsOptional()
  @IsEnum(BedStatus)
  status?: BedStatus;
}
