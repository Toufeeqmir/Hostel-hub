import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { BookingQueriesService } from './booking-queries.service.js';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService, BookingQueriesService],
})
export class BookingsModule {}
