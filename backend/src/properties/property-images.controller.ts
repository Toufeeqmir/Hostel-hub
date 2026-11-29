import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { OrganizationRequest } from '../common/types/request-context.js';
import { OrganizationMemberGuard } from '../auth/guards/organization-member.guard.js';
import { CreatePropertyImageDto } from './dto/create-property-image.dto.js';
import { PropertyImagesService } from './property-images.service.js';

@Controller('organizations/:organizationId/properties/:propertyId/images')
@UseGuards(JwtAuthGuard, OrganizationMemberGuard)
export class PropertyImagesController {
  constructor(private readonly images: PropertyImagesService) {}
  @Get() list(
    @Req() req: OrganizationRequest,
    @Param('propertyId') propertyId: string,
  ) {
    return this.images.list(req.organization.id, propertyId);
  }
  @Post('upload') upload(
    @Req() req: OrganizationRequest,
    @Param('propertyId') propertyId: string,
    @Body() dto: CreatePropertyImageDto,
  ) {
    return this.images.createUpload(req.organization.id, propertyId, dto);
  }
  @Patch(':imageId/confirm') confirm(
    @Req() req: OrganizationRequest,
    @Param('propertyId') propertyId: string,
    @Param('imageId') id: string,
  ) {
    return this.images.confirm(req.organization.id, propertyId, id);
  }
  @Delete(':imageId') remove(
    @Req() req: OrganizationRequest,
    @Param('propertyId') propertyId: string,
    @Param('imageId') id: string,
  ) {
    return this.images.remove(req.organization.id, propertyId, id);
  }
}
