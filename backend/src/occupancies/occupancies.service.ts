import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOccupancyDto } from './dto/create-occupancy.dto.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { OccupancyQueriesService } from './occupancy-queries.service.js';

@Injectable()
export class OccupanciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queries: OccupancyQueriesService,
  ) {}

  // CHECK IN TENANT
  async checkIn(organizationId: string, dto: CreateOccupancyDto) {
    // 1. Verify tenant belongs to organization and is active
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        id: dto.tenantId,
        organizationId,
        isActive: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException('Active tenant not found');
    }

    // 2. Prevent tenant from having multiple active occupancies
    const existingOccupancy = await this.prisma.occupancy.findFirst({
      where: {
        tenantId: tenant.id,
        status: 'ACTIVE',
      },
    });

    if (existingOccupancy) {
      throw new ConflictException('Tenant already has an active occupancy');
    }

    // 3. Verify bed belongs to the organization
    const bed = await this.prisma.bed.findFirst({
      where: {
        id: dto.bedId,
        room: {
          property: {
            organizationId,
            isActive: true,
          },
        },
      },
      include: {
        room: true,
      },
    });

    if (!bed) {
      throw new NotFoundException('Bed not found');
    }

    // 4. Verify room is not inactive or under maintenance
    if (bed.room.status === 'INACTIVE' || bed.room.status === 'MAINTENANCE') {
      throw new BadRequestException(
        'Cannot assign a bed in an inactive or maintenance room',
      );
    }

    // 5. Verify bed is available
    if (bed.status !== 'AVAILABLE') {
      throw new ConflictException('Bed is not available for allocation');
    }

    // 6. Create occupancy and update bed atomically
    const occupancy = await this.prisma
      .$transaction(
        async (tx) => {
          const activeTenant = await tx.tenant.findFirst({
            where: { id: tenant.id, organizationId, isActive: true },
            select: { id: true },
          });
          if (!activeTenant)
            throw new NotFoundException('Active tenant not found');

          const activeAssignment = await tx.occupancy.findFirst({
            where: { tenantId: tenant.id, status: 'ACTIVE' },
            select: { id: true },
          });
          if (activeAssignment) {
            throw new ConflictException(
              'Tenant already has an active occupancy',
            );
          }

          const bedUpdate = await tx.bed.updateMany({
            where: {
              id: bed.id,
              status: 'AVAILABLE',
            },
            data: {
              status: 'OCCUPIED',
            },
          });

          if (bedUpdate.count !== 1) {
            throw new ConflictException(
              'Bed is no longer available for allocation',
            );
          }

          return tx.occupancy.create({
            data: {
              tenantId: tenant.id,
              bedId: bed.id,
              monthlyRent: dto.monthlyRent,
              securityDeposit: dto.securityDeposit ?? 0,
              checkInDate: dto.checkInDate
                ? new Date(dto.checkInDate)
                : new Date(),
              status: 'ACTIVE',
            },
            include: {
              tenant: { select: { id: true, name: true, phone: true } },
              booking: { select: { expectedCheckOutDate: true } },
              bed: {
                include: {
                  room: true,
                },
              },
            },
          });
        },
        { isolationLevel: 'Serializable' },
      )
      .catch((error: unknown) => {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'P2034'
        ) {
          throw new ConflictException(
            'Tenant or bed availability changed; retry check-in',
          );
        }
        throw error;
      });

    return {
      message: 'Tenant checked in successfully',
      occupancy,
    };
  }

  async checkOut(organizationId: string, occupancyId: string) {
    const occupancy = await this.prisma.occupancy.findFirst({
      where: {
        id: occupancyId,
        bed: { room: { property: { organizationId } } },
      },
    });
    if (!occupancy) throw new NotFoundException('Occupancy not found');
    if (occupancy.status !== 'ACTIVE') {
      throw new ConflictException('Occupancy is not active');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const completed = await tx.occupancy.updateMany({
        where: { id: occupancyId, status: 'ACTIVE' },
        data: { status: 'COMPLETED', checkOutDate: new Date() },
      });
      if (completed.count !== 1) {
        throw new ConflictException('Occupancy has already been completed');
      }

      const releasedBed = await tx.bed.updateMany({
        where: { id: occupancy.bedId, status: 'OCCUPIED' },
        data: { status: 'AVAILABLE' },
      });
      if (releasedBed.count !== 1) {
        throw new ConflictException('Bed could not be released');
      }

      return tx.occupancy.findUnique({
        where: { id: occupancyId },
        include: {
          tenant: { select: { id: true, name: true, phone: true } },
          booking: { select: { expectedCheckOutDate: true } },
          bed: { include: { room: true } },
        },
      });
    });

    return { message: 'Tenant checked out successfully', occupancy: result };
  }

  findAll(organizationId: string, query: PaginationQueryDto) {
    return this.queries.findAll(organizationId, query);
  }

  findOne(organizationId: string, occupancyId: string) {
    return this.queries.findOne(organizationId, occupancyId);
  }

  getTenantHistory(organizationId: string, tenantId: string) {
    return this.queries.getTenantHistory(organizationId, tenantId);
  }
}
