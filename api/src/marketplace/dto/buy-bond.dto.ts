import { IsNumber, IsPositive, IsString, IsNotEmpty } from 'class-validator';

export class PrepareBuyBondDto {
  @IsNumber()
  @IsPositive()
  orderId: number;

  @IsNumber()
  @IsPositive()
  amount: number;

  @IsNumber()
  @IsPositive()
  maxPrice: number;
}

export class BuyBondDto extends PrepareBuyBondDto {
  @IsString()
  @IsNotEmpty()
  signedTxXdr: string;
}
