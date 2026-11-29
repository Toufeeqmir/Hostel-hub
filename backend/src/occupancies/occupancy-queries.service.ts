import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

const occupancyDetails = {
  tenant: { select: { id: true, name: true, phone: true } },
  booking: { select: { expectedCheckOutDate: true } },
  bed: { include: { room: { include: { property: true } } } },
};

@Injectable()
export class OccupancyQueriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string, query: PaginationQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const status = query.status?.toUpperCase();
    const validStatuses = ['ACTIVE', 'COMPLETED', 'CANCELLED'];
    if (status && !validStatuses.includes(status)) {
      throw new BadRequestException(
        'Invalid occupancy status. Use ACTIVE, COMPLETED or CANCELLED',
      );
    }

    const where = {
      bed: { room: { property: { organizationId } } },
      ...(status
        ? { status: status as 'ACTIVE' | 'COMPLETED' | 'CANCELLED' }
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
                  {
                    email: {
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

    const [totalRecords, occupancies] = await Promise.all([
      this.prisma.occupancy.count({ where }),
      this.prisma.occupancy.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: occupancyDetails,
        orderBy: { createdAt: query.sortOrder || 'desc' },
      }),
    ]);
    const totalPages = Math.ceil(totalRecords / limit);

    return {
      total: totalRecords,
      occupancies,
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

  async findOne(organizationId: string, occupancyId: string) {
    const occupancy = await this.prisma.occupancy.findFirst({
      where: {
        id: occupancyId,
        bed: { room: { property: { organizationId } } },
      },
      include: occupancyDetails,
    });
    if (!occupancy) throw new NotFoundException('Occupancy not found');
    return occupancy;
  }

  async getTenantHistory(organizationId: string, tenantId: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, organizationId },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const occupancies = await this.prisma.occupancy.findMany({
      where: { tenantId: tenant.id },
      include: { bed: { include: { room: { include: { property: true } } } } },
      orderBy: { checkInDate: 'desc' },
    });

    return {
      tenant: { id: tenant.id, name: tenant.name, isActive: tenant.isActive },
      total: occupancies.length,
      occupancies,
    };
  }
}
