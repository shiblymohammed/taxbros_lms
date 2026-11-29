import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsUUID } from 'class-validator';

/** The staff who teach a class (replaces the current list; empty removes everyone). */
export class SetTeachersDto {
  @ApiProperty({ type: [String], description: 'Staff profile IDs' })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  staffIds!: string[];
}
