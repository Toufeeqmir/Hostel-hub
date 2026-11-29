import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { OccupancyQueriesService } from './occupancy-queries.service.js';
import { OccupanciesService } from './occupancies.service.js';

function createService(prisma: Record<string, unknown>) {
  const database = prisma as unknown as PrismaService;
  return new OccupanciesService(
    database,
    new OccupancyQueriesService(database),
  );
}

describe('OccupanciesService allocation safeguards', () => {
  it('does not check in a tenant with an active occupancy', async () => {
    const findBed = vi.fn();
    const service = createService({
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
      occupancy: {
        findFirst: vi.fn().mockResolvedValue({ id: 'occupancy-1' }),
      },
      bed: { findFirst: findBed },
    });
    await expect(
      service.checkIn('org-1', {
        tenantId: 'tenant-1',
        bedId: 'bed-1',
        monthlyRent: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(findBed).not.toHaveBeenCalled();
  });

  it('does not create an occupancy if another transaction claimed the bed', async () => {
    const create = vi.fn();
    const tx = {
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
      occupancy: { findFirst: vi.fn().mockResolvedValue(null), create },
      bed: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
    };
    const prisma = {
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
      occupancy: { findFirst: vi.fn().mockResolvedValue(null) },
      bed: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'bed-1',
          status: 'AVAILABLE',
          room: { status: 'AVAILABLE' },
        }),
      },
      $transaction: vi.fn((callback: (value: typeof tx) => unknown) =>
        callback(tx),
      ),
    };
    const service = createService(prisma);
    await expect(
      service.checkIn('org-1', {
        tenantId: 'tenant-1',
        bedId: 'bed-1',
        monthlyRent: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });
});
