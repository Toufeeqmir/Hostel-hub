import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OrganizationMemberGuard } from '../auth/guards/organization-member.guard.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import type { OrganizationRequest } from '../common/types/request-context.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { CreatePropertyCommentDto } from './dto/create-property-comment.dto.js';
import { PropertyProfileService } from './property-profile.service.js';

@Controller('organizations/:organizationId/properties/:propertyId')
@UseGuards(JwtAuthGuard, OrganizationMemberGuard)
export class PropertyProfileController {
  constructor(private readonly service: PropertyProfileService) {}
  @Get('reviews') reviews(
    @Req() req: OrganizationRequest,
    @Param('propertyId') id: string,
    @Query() q: PaginationQueryDto,
  ) {
    return this.service.reviews(req.organization.id, id, q);
  }
  @Post('reviews') addReview(
    @Req() req: OrganizationRequest,
    @Param('propertyId') id: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.service.addReview(req.organization.id, id, dto);
  }
  @Get('comments') comments(
    @Req() req: OrganizationRequest,
    @Param('propertyId') id: string,
    @Query() q: PaginationQueryDto,
  ) {
    return this.service.comments(req.organization.id, id, q);
  }
  @Post('comments') addComment(
    @Req() req: OrganizationRequest,
    @Param('propertyId') id: string,
    @Body() dto: CreatePropertyCommentDto,
  ) {
    return this.service.addComment(
      req.organization.id,
      id,
      req.user.userId,
      dto,
    );
  }
}
