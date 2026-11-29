import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const bookingView = {
  tenant: { select: { id: true, name: true, phone: true } },
  bed: {
    select: {
      id: true,
      bedNumber: true,
      room: {
        select: {
          id: true,
          roomNumber: true,
          property: { select: { id: true, name: true } },
        },
      },
    },
  },
};

@Injectable()
export class BookingQueriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string, query: PaginationQueryDto) {
    const status = query.status?.toUpperCase();
    const validStatuses = ['CONFIRMED', 'CANCELLED', 'CHECKED_IN'];

    if (status && !validStatuses.includes(status)) {
      throw new BadRequestException('Invalid booking status');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where = {
      bed: { room: { property: { organizationId } } },
      ...(status
        ? { status: status as 'CONFIRMED' | 'CANCELLED' | 'CHECKED_IN' }
        : {}),
      ...(query.search
        ? {
            tenant: {
              is: {
                OR: [
                  {
                    name: {
                      contains: query.search,
                      mode: 'insensitive' as const,
                    },
                  },
                  { phone: { contains: query.search } },
                ],
              },
            },
          }
        : {}),
    };

    const [totalRecords, bookings] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: query.sortOrder ?? 'desc' },
        include: bookingView,
      }),
    ]);
    const totalPages = Math.ceil(totalRecords / limit);

    return {
      bookings,
      pagination: {
        totalRecords,
        currentPage: page,
        pageSize: limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(organizationId: string, bookingId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, bed: { room: { property: { organizationId } } } },
      include: bookingView,
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }
}
