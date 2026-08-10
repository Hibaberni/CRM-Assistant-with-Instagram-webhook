import { IsEmail, IsString, MinLength, IsOptional, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(6) password: string;
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() organizationId?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsIn(['ADMIN', 'MANAGER', 'CLIENT']) role?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() parentClientId?: string;
}
