import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GovernanceService } from './governance.service';
import {
  PrepareProposeDto,
  PrepareVoteDto,
  SubmitSignedTxDto,
  SubmitVoteDto,
} from './dto/governance.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { PreparedTransaction } from '../stellar/contract.service';
import {
  GovernanceConfigResponse,
  GovernanceTxResponse,
  ProposalResponse,
} from './interfaces/governance.interface';

@Controller('governance')
export class GovernanceController {
  constructor(private readonly governanceService: GovernanceService) {}

  @Get('config')
  async getConfig(): Promise<GovernanceConfigResponse> {
    return this.governanceService.getConfig();
  }

  @Get('proposals')
  async listProposals(@Query() query: PaginationDto) {
    return this.governanceService.listProposals(query.page, query.limit);
  }

  @Get('proposals/:id')
  async getProposal(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProposalResponse> {
    return this.governanceService.getProposal(id);
  }

  @Post('proposals/prepare')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async preparePropose(
    @Body() dto: PrepareProposeDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PreparedTransaction> {
    return this.governanceService.preparePropose(dto, req.user.walletAddress);
  }

  @Post('proposals')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async propose(
    @Body() dto: SubmitSignedTxDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<GovernanceTxResponse> {
    return this.governanceService.propose(dto, req.user.walletAddress);
  }

  @Post('proposals/:id/vote/prepare')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async prepareVote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PrepareVoteDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PreparedTransaction> {
    return this.governanceService.prepareVote(id, dto, req.user.walletAddress);
  }

  @Post('proposals/:id/vote')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async vote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitVoteDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<GovernanceTxResponse> {
    return this.governanceService.vote(id, dto, req.user.walletAddress);
  }

  @Post('proposals/:id/execute/prepare')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async prepareExecute(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<PreparedTransaction> {
    return this.governanceService.prepareExecute(id, req.user.walletAddress);
  }

  @Post('proposals/:id/execute')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async execute(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitSignedTxDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<GovernanceTxResponse> {
    return this.governanceService.execute(id, dto, req.user.walletAddress);
  }
}
