import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReviewDto {
  @IsString() @IsNotEmpty() @MaxLength(150) reviewerName: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsString() @IsNotEmpty() @MaxLength(2000) comment: string;
  @IsOptional() @IsDateString() reviewedAt?: string;
}
