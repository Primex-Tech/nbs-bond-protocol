import {
  IsString,
  IsNumber,
  IsPositive,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';

export class PrepareListBondDto {
  @IsNumber()
  @IsPositive()
  bondId: number;

  @IsNumber()
  @IsPositive()
  amount: number;

  @IsNumber()
  @IsPositive()
  pricePerToken: number;

  @IsString()
  @IsEnum(['USDC', 'XLM'])
  quoteAsset: 'USDC' | 'XLM';

  @IsNumber()
  @Min(1)
  @Max(2592000)
  @IsOptional()
  expiresAfterSeconds?: number = 86400;
}

export class ListBondDto extends PrepareListBondDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}
