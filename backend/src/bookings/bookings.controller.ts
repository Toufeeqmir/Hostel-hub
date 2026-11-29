import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OrganizationMemberGuard } from '../auth/guards/organization-member.guard.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import type { OrganizationRequest } from '../common/types/request-context.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { BookingsService } from './bookings.service.js';

@Controller('organizations/:organizationId/bookings')
@UseGuards(JwtAuthGuard, OrganizationMemberGuard)
export class BookingsController {
  constructor(private readonly service: BookingsService) {}
  @Post() create(
    @Req() req: OrganizationRequest,
    @Body() dto: CreateBookingDto,
  ) {
    return this.service.create(req.organization.id, dto);
  }
  @Get() findAll(
    @Req() req: OrganizationRequest,
    @Query() query: PaginationQueryDto,
  ) {
    return this.service.findAll(req.organization.id, query);
  }
  @Get(':bookingId') findOne(
    @Req() req: OrganizationRequest,
    @Param('bookingId') id: string,
  ) {
    return this.service.findOne(req.organization.id, id);
  }
  @Patch(':bookingId/cancel') cancel(
    @Req() req: OrganizationRequest,
    @Param('bookingId') id: string,
  ) {
    return this.service.cancel(req.organization.id, id);
  }
  @Patch(':bookingId/check-in') checkIn(
    @Req() req: OrganizationRequest,
    @Param('bookingId') id: string,
  ) {
    return this.service.checkIn(req.organization.id, id);
  }
}
