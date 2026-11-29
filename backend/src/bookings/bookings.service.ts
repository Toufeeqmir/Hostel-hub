import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import {
  BookingQueriesService,
  bookingView,
} from './booking-queries.service.js';

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queries: BookingQueriesService,
  ) {}

  findAll(organizationId: string, query: PaginationQueryDto) {
    return this.queries.findAll(organizationId, query);
  }

  findOne(organizationId: string, bookingId: string) {
    return this.queries.findOne(organizationId, bookingId);
  }

  async create(organizationId: string, dto: CreateBookingDto) {
    const start = new Date(dto.checkInDate);
    const end = new Date(dto.expectedCheckOutDate);
    if (end <= start)
      throw new BadRequestException(
        'Expected check-out must be after check-in',
      );
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: dto.tenantId, organizationId, isActive: true },
      select: { id: true },
    });
    if (!tenant) throw new NotFoundException('Active tenant not found');
    const bed = await this.prisma.bed.findFirst({
      where: {
        id: dto.bedId,
        room: { property: { organizationId, isActive: true } },
      },
      include: { room: true },
    });
    if (!bed) throw new NotFoundException('Bed not found');
    if (bed.room.status === 'INACTIVE' || bed.room.status === 'MAINTENANCE')
      throw new BadRequestException(
        'Cannot reserve a bed in an inactive or maintenance room',
      );
    if (bed.status !== 'AVAILABLE')
      throw new ConflictException('Bed is not available for reservation');
    return this.writeConflict(async () =>
      this.prisma.$transaction(
        async (tx) => {
          const currentTenant = await tx.tenant.findFirst({
            where: { id: tenant.id, organizationId, isActive: true },
            select: { id: true },
          });
          if (!currentTenant)
            throw new NotFoundException('Active tenant not found');
          const reserved = await tx.bed.updateMany({
            where: {
              id: bed.id,
              status: 'AVAILABLE',
              room: {
                property: { organizationId, isActive: true },
                status: { notIn: ['INACTIVE', 'MAINTENANCE'] },
              },
            },
            data: { status: 'RESERVED' },
          });
          if (reserved.count !== 1)
            throw new ConflictException(
              'Bed availability changed; refresh and retry',
            );
          return tx.booking.create({
            data: {
              tenantId: tenant.id,
              bedId: bed.id,
              checkInDate: start,
              expectedCheckOutDate: end,
              monthlyRent: dto.monthlyRent,
              securityDeposit: dto.securityDeposit ?? 0,
              notes: dto.notes?.trim() || undefined,
            },
            include: bookingView,
          });
        },
        { isolationLevel: 'Serializable' },
      ),
    );
  }

  async cancel(organizationId: string, bookingId: string) {
    const booking = await this.findOne(organizationId, bookingId);
    if (booking.status !== 'CONFIRMED')
      throw new ConflictException('Only confirmed bookings can be cancelled');
    return this.writeConflict(async () =>
      this.prisma.$transaction(
        async (tx) => {
          const cancelled = await tx.booking.updateMany({
            where: { id: bookingId, status: 'CONFIRMED' },
            data: { status: 'CANCELLED' },
          });
          if (cancelled.count !== 1)
            throw new ConflictException(
              'Booking status changed; refresh and retry',
            );
          const released = await tx.bed.updateMany({
            where: { id: booking.bedId, status: 'RESERVED' },
            data: { status: 'AVAILABLE' },
          });
          if (released.count !== 1)
            throw new ConflictException('Reserved bed could not be released');
          return tx.booking.findUnique({
            where: { id: bookingId },
            include: bookingView,
          });
        },
        { isolationLevel: 'Serializable' },
      ),
    );
  }

  async checkIn(organizationId: string, bookingId: string) {
    const booking = await this.findOne(organizationId, bookingId);
    if (booking.status !== 'CONFIRMED')
      throw new ConflictException('Only confirmed bookings can be checked in');
    if (booking.checkInDate > new Date())
      throw new BadRequestException(
        'Booking cannot be checked in before its scheduled date',
      );
    const activeStay = await this.prisma.occupancy.findFirst({
      where: { tenantId: booking.tenant.id, status: 'ACTIVE' },
      select: { id: true },
    });
    if (activeStay)
      throw new ConflictException('Tenant already has an active occupancy');
    return this.writeConflict(async () =>
      this.prisma.$transaction(
        async (tx) => {
          const active = await tx.occupancy.findFirst({
            where: { tenantId: booking.tenant.id, status: 'ACTIVE' },
            select: { id: true },
          });
          if (active)
            throw new ConflictException(
              'Tenant already has an active occupancy',
            );
          const checkedIn = await tx.booking.updateMany({
            where: { id: bookingId, status: 'CONFIRMED' },
            data: { status: 'CHECKED_IN' },
          });
          if (checkedIn.count !== 1)
            throw new ConflictException(
              'Booking status changed; refresh and retry',
            );
          const occupied = await tx.bed.updateMany({
            where: { id: booking.bed.id, status: 'RESERVED' },
            data: { status: 'OCCUPIED' },
          });
          if (occupied.count !== 1)
            throw new ConflictException('Reserved bed is no longer available');
          await tx.occupancy.create({
            data: {
              bookingId,
              tenantId: booking.tenant.id,
              bedId: booking.bed.id,
              checkInDate: booking.checkInDate,
              monthlyRent: booking.monthlyRent,
              securityDeposit: booking.securityDeposit,
              status: 'ACTIVE',
            },
          });
          return tx.booking.findUnique({
            where: { id: bookingId },
            include: bookingView,
          });
        },
        { isolationLevel: 'Serializable' },
      ),
    );
  }

  private async writeConflict<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      )
        throw new ConflictException(
          'Booking availability changed; refresh and retry',
        );
      throw error;
    }
  }
}
