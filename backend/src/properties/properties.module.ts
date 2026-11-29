import { Module } from '@nestjs/common';
import { PropertiesController } from './properties.controller.js';
import { PropertiesService } from './properties.service.js';
import { OrganizationMemberGuard } from '../auth/guards/organization-member.guard.js';
import { PropertyProfileController } from './property-profile.controller.js';
import { PropertyProfileService } from './property-profile.service.js';
import { PropertyImagesController } from './property-images.controller.js';
import { PropertyImagesService } from './property-images.service.js';

@Module({
  controllers: [
    PropertiesController,
    PropertyProfileController,
    PropertyImagesController,
  ],
  providers: [
    PropertiesService,
    PropertyProfileService,
    PropertyImagesService,
    OrganizationMemberGuard,
  ],
})
export class PropertiesModule {}
