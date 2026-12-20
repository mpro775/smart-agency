import { BadRequestException } from '@nestjs/common';

export const projectLinkTypes = [
  'google_play',
  'app_store',
  'huawei_appgallery',
  'microsoft_store',
  'website',
  'live_demo',
  'github',
  'documentation',
  'download',
  'custom',
] as const;
export type ProjectLinkType = (typeof projectLinkTypes)[number];

interface LinkInput {
  type: ProjectLinkType;
  label: string;
  labelEn?: string;
  url: string;
  isActive?: boolean;
  order?: number;
}

function urlKey(url: string) {
  try {
    return new URL(url.trim()).href;
  } catch {
    return url.trim();
  }
}

// Compare normalized URLs but persist the original query string and encoding.
export function normalizeLinks(links: LinkInput[], primary?: string) {
  if (!Array.isArray(links))
    throw new BadRequestException('Expected an array of project links');
  const seen = new Set(primary ? [urlKey(primary)] : []);
  return links.map(({ type, label, labelEn, url, isActive, order }, index) => {
    const key = urlKey(url);
    if (seen.has(key))
      throw new BadRequestException(
        'Project URLs must be unique, including the main URL',
      );
    seen.add(key);
    return {
      type,
      label: label.trim(),
      ...(labelEn?.trim() ? { labelEn: labelEn.trim() } : {}),
      url: url.trim(),
      isActive: isActive ?? true,
      order: order ?? index + 1,
    };
  });
}
