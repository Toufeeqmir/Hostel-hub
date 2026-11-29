import { Module } from '@nestjs/common';

import { OccupanciesController } from './occupancies.controller.js';
import { OccupanciesService } from './occupancies.service.js';
import { OccupancyQueriesService } from './occupancy-queries.service.js';

@Module({
  controllers: [OccupanciesController],
  providers: [OccupanciesService, OccupancyQueriesService],
})
export class OccupanciesModule {}
