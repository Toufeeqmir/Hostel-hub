import { IsIn } from 'class-validator';

export class CreatePropertyImageDto {
  @IsIn(['image/jpeg', 'image/png', 'image/webp']) contentType: string;
}
