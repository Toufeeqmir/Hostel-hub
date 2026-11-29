import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { CreatePropertyCommentDto } from './dto/create-property-comment.dto.js';

@Injectable()
export class PropertyProfileService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertActiveProperty(orgId: string, propertyId: string) {
    const property = await this.prisma.property.findFirst({
      where: { id: propertyId, organizationId: orgId, isActive: true },
      select: { id: true },
    });
    if (!property) throw new NotFoundException('Active property not found');
  }

  async reviews(orgId: string, propertyId: string, query: PaginationQueryDto) {
    await this.assertActiveProperty(orgId, propertyId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where = { propertyId };
    const [reviews, totalRecords, aggregate] = await Promise.all([
      this.prisma.propertyReview.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { reviewedAt: 'desc' },
      }),
      this.prisma.propertyReview.count({ where }),
      this.prisma.propertyReview.aggregate({ where, _avg: { rating: true } }),
    ]);
    return {
      reviews,
      averageRating: aggregate._avg.rating,
      pagination: {
        totalRecords,
        currentPage: page,
        pageSize: limit,
        totalPages: Math.ceil(totalRecords / limit),
      },
    };
  }

  async addReview(orgId: string, propertyId: string, dto: CreateReviewDto) {
    await this.assertActiveProperty(orgId, propertyId);
    return this.prisma.propertyReview.create({
      data: {
        propertyId,
        reviewerName: dto.reviewerName.trim(),
        rating: dto.rating,
        comment: dto.comment.trim(),
        reviewedAt: dto.reviewedAt ? new Date(dto.reviewedAt) : new Date(),
      },
    });
  }

  async comments(orgId: string, propertyId: string, query: PaginationQueryDto) {
    await this.assertActiveProperty(orgId, propertyId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where = { propertyId };
    const [comments, totalRecords] = await Promise.all([
      this.prisma.propertyComment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { author: { select: { id: true, name: true } } },
      }),
      this.prisma.propertyComment.count({ where }),
    ]);
    return {
      comments,
      pagination: {
        totalRecords,
        currentPage: page,
        pageSize: limit,
        totalPages: Math.ceil(totalRecords / limit),
      },
    };
  }

  async addComment(
    orgId: string,
    propertyId: string,
    authorId: string,
    dto: CreatePropertyCommentDto,
  ) {
    await this.assertActiveProperty(orgId, propertyId);
    return this.prisma.propertyComment.create({
      data: { propertyId, authorId, content: dto.content.trim() },
      include: { author: { select: { id: true, name: true } } },
    });
  }
}
