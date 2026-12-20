import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Technology } from '../../technologies/schemas/technology.schema';

import { projectLinkTypes, type ProjectLinkType } from '../project-links';

@Schema({ _id: false })
export class ProjectAdditionalLink {
  @Prop({ type: String, required: true, enum: projectLinkTypes })
  type: ProjectLinkType;

  @Prop({ required: true, trim: true })
  label: string;

  @Prop({ trim: true })
  labelEn?: string;

  @Prop({ required: true, trim: true })
  url: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ required: true, min: 0 })
  order: number;
}

export type ProjectDocument = Project & Document;

@Schema({ _id: false })
export class ProjectResult {
  @Prop({ required: true })
  label: string;

  @Prop({ required: false })
  labelEn?: string;

  @Prop({ required: true })
  value: string;

  @Prop({ required: false })
  valueEn?: string;
}

@Schema({ _id: false })
export class ProjectImages {
  @Prop()
  cover: string;

  @Prop({ type: [String], default: [] })
  gallery: string[];
}

@Schema({ _id: false })
export class ProjectSeo {
  @Prop()
  metaTitle: string;

  @Prop({ required: false })
  metaTitleEn?: string;

  @Prop()
  metaDescription: string;

  @Prop({ required: false })
  metaDescriptionEn?: string;

  @Prop({ type: [String], default: [] })
  keywords: string[];

  @Prop({ required: false })
  keywordsEn?: string[];
}

@Schema({ _id: false })
export class ProjectStat {
  @Prop({ required: true })
  label: string;

  @Prop({ required: false })
  labelEn?: string;

  @Prop({ required: true })
  value: string;

  @Prop({ required: false })
  valueEn?: string;

  @Prop()
  description?: string;

  @Prop({ required: false })
  descriptionEn?: string;
}

@Schema({ timestamps: true })
export class Project {
  @Prop({ required: true })
  title: string;

  @Prop({ required: false })
  titleEn?: string;

  @Prop({ required: true, unique: true, lowercase: true })
  slug: string;

  @Prop({ required: true })
  summary: string;

  @Prop({ required: false })
  summaryEn?: string;

  @Prop()
  challenge: string;

  @Prop({ required: false })
  challengeEn?: string;

  @Prop()
  solution: string;

  @Prop({ required: false })
  solutionEn?: string;

  @Prop({ type: [ProjectResult], default: [] })
  results: ProjectResult[];

  @Prop({ type: [String], default: [] })
  features: string[];

  @Prop({ required: false })
  featuresEn?: string[];

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Technology' }] })
  technologies: Technology[] | Types.ObjectId[];

  @Prop({ type: ProjectImages, default: {} })
  images: ProjectImages;

  @Prop()
  projectUrl: string;

  @Prop({ type: [ProjectAdditionalLink], default: [] })
  additionalLinks: ProjectAdditionalLink[];

  @Prop()
  clientName: string;

  @Prop({ required: false })
  clientNameEn?: string;

  @Prop({
    type: [{ type: Types.ObjectId, ref: 'ProjectCategory' }],
    default: [],
  })
  categoryIds?: Types.ObjectId[];

  @Prop()
  industry?: string;

  @Prop({ required: false })
  industryEn?: string;

  @Prop()
  duration?: string;

  @Prop({ required: false })
  durationEn?: string;

  @Prop()
  year?: string;

  @Prop()
  clientLogo?: string;

  @Prop({ default: 0 })
  sortOrder?: number;

  @Prop({ default: 0 })
  featuredOrder?: number;

  @Prop()
  videoUrl?: string;

  @Prop({ type: [ProjectStat], default: [] })
  stats?: ProjectStat[];

  @Prop({ default: false })
  isFeatured: boolean;

  @Prop({ type: ProjectSeo, default: {} })
  seo: ProjectSeo;

  @Prop({ default: true })
  isPublished: boolean;

  createdAt?: Date;
  updatedAt?: Date;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);

// Indexes for faster queries
ProjectSchema.index({ slug: 1 }, { unique: true });
ProjectSchema.index({ isFeatured: 1 });
ProjectSchema.index({ categoryIds: 1 });
ProjectSchema.index({ isPublished: 1 });
ProjectSchema.index({ technologies: 1 });
ProjectSchema.index({ sortOrder: 1 });
ProjectSchema.index({ featuredOrder: 1 });
ProjectSchema.index({ isPublished: 1, isFeatured: 1, sortOrder: 1 });
ProjectSchema.index({ createdAt: -1 });
ProjectSchema.index({
  title: 'text',
  titleEn: 'text',
  summary: 'text',
  summaryEn: 'text',
  industry: 'text',
  industryEn: 'text',
});
