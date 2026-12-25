import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RetirementsService } from './retirements.service';
import { PrepareRetireCreditsDto, RetireCreditsDto } from './dto/retire-credits.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { PreparedTransaction } from '../stellar/contract.service';
import {
  RetirementCertificateResponse,
  RetirementRecordResponse,
  RetireCreditsResult,
} from './interfaces/retirement.interface';

@Controller('retirements')
export class RetirementsController {
  constructor(private readonly retirementsService: RetirementsService) {}

  @Post('prepare')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async prepareRetireCredits(
    @Body() dto: PrepareRetireCreditsDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PreparedTransaction> {
    return this.retirementsService.prepareRetireCredits(dto, req.user.walletAddress);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async retireCredits(
    @Body() dto: RetireCreditsDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<RetireCreditsResult> {
    return this.retirementsService.retireCredits(dto, req.user.walletAddress);
  }

  @Get('holder/:address')
  async getHolderRetirements(@Param('address') address: string) {
    return this.retirementsService.getHolderRetirements(address);
  }

  @Get('bond/:bondId/holder/:address')
  async getBondCertificates(
    @Param('bondId', ParseIntPipe) bondId: number,
    @Param('address') address: string,
  ): Promise<RetirementCertificateResponse[]> {
    return this.retirementsService.getBondCertificates(bondId, address);
  }

  @Get(':id/certificate')
  async getRetirementCertificate(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<RetirementCertificateResponse> {
    return this.retirementsService.getRetirementCertificate(id);
  }

  @Get(':id')
  async getRetirementRecord(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<RetirementRecordResponse> {
    return this.retirementsService.getRetirementRecord(id);
  }
}
