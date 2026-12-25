import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsPositive, IsString, Min } from 'class-validator';

export class PrepareRetireCreditsDto {
  @IsNumber()
  @IsPositive()
  bondId: number;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsInt()
  @Min(0)
  periodIndex: number;

  @IsNumber()
  @IsPositive()
  amount: number;

  @IsEnum(['Carbon', 'Biodiversity', 'BlueCarbon'])
  creditType: 'Carbon' | 'Biodiversity' | 'BlueCarbon';

  @IsString()
  @IsNotEmpty()
  certificateHash: string;
}

export class RetireCreditsDto extends PrepareRetireCreditsDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}
