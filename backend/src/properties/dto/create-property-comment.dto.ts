import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreatePropertyCommentDto {
  @IsString() @IsNotEmpty() @MaxLength(2000) content: string;
}
