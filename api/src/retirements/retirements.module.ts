import { Module } from '@nestjs/common';
import { RetirementsController } from './retirements.controller';
import { RetirementsService } from './retirements.service';
import { StellarModule } from '../stellar/stellar.module';

@Module({
  imports: [StellarModule],
  controllers: [RetirementsController],
  providers: [RetirementsService],
  exports: [RetirementsService],
})
export class RetirementsModule {}
