import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBookingDto {
  @IsString() @IsNotEmpty() tenantId: string;
  @IsString() @IsNotEmpty() bedId: string;
  @IsDateString() checkInDate: string;
  @IsDateString() expectedCheckOutDate: string;
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  monthlyRent: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  securityDeposit?: number;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}
