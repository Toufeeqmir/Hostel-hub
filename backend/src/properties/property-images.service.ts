import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePropertyImageDto } from './dto/create-property-image.dto.js';

const maxBytes = 5 * 1024 * 1024;
const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Injectable()
export class PropertyImagesService {
  private readonly client: S3Client;
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const endpoint = config.get<string>('AWS_S3_ENDPOINT');
    this.client = new S3Client({
      region: config.get<string>('AWS_REGION') ?? 'us-east-1',
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    });
  }
  private bucket() {
    const bucket = this.config.get<string>('AWS_S3_BUCKET');
    if (!bucket)
      throw new ServiceUnavailableException(
        'Property image storage is not configured',
      );
    return bucket;
  }
  private async property(org: string, id: string) {
    const value = await this.prisma.property.findFirst({
      where: { id, organizationId: org, isActive: true },
      select: { id: true, organizationId: true },
    });
    if (!value) throw new NotFoundException('Active property not found');
    return value;
  }
  async createUpload(
    org: string,
    propertyId: string,
    dto: CreatePropertyImageDto,
  ) {
    const property = await this.property(org, propertyId);
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const abandoned = await this.prisma.propertyImage.findMany({
      where: { propertyId, uploadedAt: null, createdAt: { lt: cutoff } },
      select: { id: true, objectKey: true },
    });
    await Promise.all(
      abandoned.map((image) =>
        this.client.send(
          new DeleteObjectCommand({
            Bucket: this.bucket(),
            Key: image.objectKey,
          }),
        ),
      ),
    );
    if (abandoned.length)
      await this.prisma.propertyImage.deleteMany({
        where: { id: { in: abandoned.map((image) => image.id) } },
      });
    const count = await this.prisma.propertyImage.count({
      where: { propertyId },
    });
    if (count >= 20)
      throw new BadRequestException('A property can have up to 20 images');
    const key = `organizations/${org}/properties/${property.id}/${randomUUID()}.${extensions[dto.contentType]}`;
    const image = await this.prisma.propertyImage.create({
      data: { propertyId, objectKey: key, contentType: dto.contentType },
    });
    const post = await createPresignedPost(this.client, {
      Bucket: this.bucket(),
      Key: key,
      Expires: 300,
      Fields: { 'Content-Type': dto.contentType },
      Conditions: [
        ['content-length-range', 1, maxBytes],
        ['eq', '$Content-Type', dto.contentType],
      ],
    });
    return { imageId: image.id, ...post, maxBytes };
  }
  async confirm(org: string, propertyId: string, imageId: string) {
    const image = await this.prisma.propertyImage.findFirst({
      where: {
        id: imageId,
        property: { id: propertyId, organizationId: org, isActive: true },
      },
    });
    if (!image) throw new NotFoundException('Image upload not found');
    if (!image.uploadedAt) {
      const head = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket(), Key: image.objectKey }),
      );
      if (
        !head.ContentLength ||
        head.ContentLength > maxBytes ||
        head.ContentType !== image.contentType
      )
        throw new BadRequestException(
          'Uploaded file does not match the image policy',
        );
      await this.prisma.propertyImage.update({
        where: { id: image.id },
        data: { uploadedAt: new Date() },
      });
    }
    return { id: image.id, contentType: image.contentType };
  }
  async list(org: string, propertyId: string) {
    await this.property(org, propertyId);
    const images = await this.prisma.propertyImage.findMany({
      where: { propertyId, uploadedAt: { not: null } },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    return Promise.all(
      images.map(async (image) => ({
        id: image.id,
        contentType: image.contentType,
        createdAt: image.createdAt,
        url: await getSignedUrl(
          this.client,
          new GetObjectCommand({ Bucket: this.bucket(), Key: image.objectKey }),
          { expiresIn: 600 },
        ),
      })),
    );
  }
  async remove(org: string, propertyId: string, imageId: string) {
    const image = await this.prisma.propertyImage.findFirst({
      where: {
        id: imageId,
        property: { id: propertyId, organizationId: org, isActive: true },
      },
    });
    if (!image) throw new NotFoundException('Property image not found');
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket(), Key: image.objectKey }),
    );
    await this.prisma.propertyImage.delete({ where: { id: image.id } });
    return { message: 'Property image removed' };
  }
}
