import {
  ArrayMaxSize,
  IsArray, IsOptional,
  IsString,
} from 'class-validator';

import type { VerifyRosterRequest } from '@shared/api.interface';

export class VerifyRosterDto implements VerifyRosterRequest {
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  personKeys!: string[];
 @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({each:true}) extraRecipientUserIds?:string[];
}
