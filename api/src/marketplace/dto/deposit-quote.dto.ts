import { IsEnum, IsNumber, IsPositive, IsString, IsNotEmpty } from 'class-validator';

export class PrepareDepositQuoteDto {
  @IsEnum(['USDC', 'XLM'])
  asset: 'USDC' | 'XLM';

  @IsNumber()
  @IsPositive()
  amount: number;
}

export class DepositQuoteDto extends PrepareDepositQuoteDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}
