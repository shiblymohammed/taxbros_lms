import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsOptional, IsUUID } from 'class-validator';

/** Optional device location, used when the institute location check is on. */
export class LocationDto {
  @ApiPropertyOptional({ example: 9.9312 })
  @IsOptional()
  @IsLatitude()
  latitude?: number;

  @ApiPropertyOptional({ example: 76.2673 })
  @IsOptional()
  @IsLongitude()
  longitude?: number;
}

export class StudentCheckInDto extends LocationDto {
  @ApiProperty({ description: "Today's class register to check in to (check-in must be open)" })
  @IsUUID()
  registerId: string;
}

export class StudentCheckOutDto {
  @ApiProperty({ description: "Today's class register to check out of (you must have checked in)" })
  @IsUUID()
  registerId: string;
}
