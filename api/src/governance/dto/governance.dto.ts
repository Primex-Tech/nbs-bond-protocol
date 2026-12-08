import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { IsStellarAddress } from '../../common/decorators/is-stellar-address.decorator';

export class PrepareProposeDto {
  @IsString()
  @IsNotEmpty()
  target: string;

  @IsString()
  @IsNotEmpty()
  method: string;

  @IsArray()
  @IsOptional()
  args?: (string | number)[];

  @IsString()
  @IsNotEmpty()
  description: string;
}

export class SubmitSignedTxDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}

export class PrepareVoteDto {
  @IsEnum(['approve', 'veto'])
  choice: 'approve' | 'veto';
}

export class SubmitVoteDto extends PrepareVoteDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}

export class CheckSignerDto {
  @IsString()
  @IsStellarAddress()
  address: string;
}
