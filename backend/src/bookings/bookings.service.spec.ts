import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { BookingQueriesService } from './booking-queries.service.js';
import { BookingsService } from './bookings.service.js';

function createService(prisma: Record<string, unknown>) {
  const database = prisma as unknown as PrismaService;
  return new BookingsService(database, new BookingQueriesService(database));
}

describe('BookingsService organization and bed safeguards', () => {
  it('scopes booking detail reads to the member organization', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const service = createService({ booking: { findFirst } });
    await expect(service.findOne('org-1', 'booking-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'booking-1',
          bed: { room: { property: { organizationId: 'org-1' } } },
        },
      }),
    );
  });

  it('does not create a booking if the bed became unavailable before reservation', async () => {
    const create = vi.fn();
    const tx = {
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
      bed: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      booking: { create },
    };
    const prisma = {
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: 'tenant-1' }) },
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
      service.create('org-1', {
        tenantId: 'tenant-1',
        bedId: 'bed-1',
        checkInDate: '2027-01-01',
        expectedCheckOutDate: '2027-01-02',
        monthlyRent: 100,
        securityDeposit: 0,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects check-out dates that are not later than check-in', async () => {
    const tenant = vi.fn();
    const service = createService({ tenant: { findFirst: tenant } });
    await expect(
      service.create('org-1', {
        tenantId: 'tenant-1',
        bedId: 'bed-1',
        checkInDate: '2027-01-02',
        expectedCheckOutDate: '2027-01-01',
        monthlyRent: 100,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tenant).not.toHaveBeenCalled();
  });

  it('does not cancel a booking that has already checked in', async () => {
    const service = createService({
      booking: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'booking-1',
          bedId: 'bed-1',
          status: 'CHECKED_IN',
        }),
      },
    });
    await expect(service.cancel('org-1', 'booking-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
