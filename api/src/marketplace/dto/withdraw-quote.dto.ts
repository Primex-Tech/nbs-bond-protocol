import { IsEnum, IsNumber, IsPositive, IsString, IsNotEmpty } from 'class-validator';

export class PrepareWithdrawQuoteDto {
  @IsEnum(['USDC', 'XLM'])
  asset: 'USDC' | 'XLM';

  @IsNumber()
  @IsPositive()
  amount: number;
}

export class WithdrawQuoteDto extends PrepareWithdrawQuoteDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}
