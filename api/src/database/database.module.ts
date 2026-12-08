import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { IndexerService } from './indexer.service';

@Global()
@Module({
  providers: [DatabaseService, IndexerService],
  exports: [DatabaseService, IndexerService],
})
export class DatabaseModule {}
