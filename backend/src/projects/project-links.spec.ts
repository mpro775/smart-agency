import { ValidationPipe } from '@nestjs/common';
import { UpdateProjectDto } from './dto/update-project.dto';
import { normalizeLinks } from './project-links';

const pipe = new ValidationPipe({
  transform: true,
  transformOptions: { enableImplicitConversion: true },
  whitelist: true,
  forbidNonWhitelisted: true,
});
const parse = (additionalLinks: unknown) =>
  pipe.transform(
    { additionalLinks },
    { type: 'body', metatype: UpdateProjectDto },
  ) as Promise<UpdateProjectDto>;
const link = {
  type: 'google_play',
  label: ' تطبيق ',
  url: ' https://play.google.com/store/apps/details?id=a ',
};

describe('Additional project links', () => {
  it.each([
    { isActive: 'false' },
    { isActive: 0 },
    { order: '1' },
    { order: -1 },
    { order: 1.5 },
    { url: 'javascript:alert(1)' },
    { url: 'data:text/plain,test' },
    { url: 'ftp://example.org' },
    { url: 'example.com' },
    { url: 'https://' },
    { type: 'other' },
    { label: ' ' },
    { label: 4 },
    { labelEn: '<svg/>' },
  ])('rejects invalid input %j', async (patch) => {
    await expect(parse([{ ...link, ...patch }])).rejects.toThrow();
  });
  it('trims text, defaults by position and keeps distinct query strings', async () => {
    const dto = await parse([
      link,
      { ...link, url: link.url.trim() + '&id=%2F', isActive: false },
    ]);
    const links = normalizeLinks(dto.additionalLinks!);
    expect(links[0]).toEqual({
      ...link,
      label: 'تطبيق',
      url: link.url.trim(),
      isActive: true,
      order: 1,
    });
    expect(links[1]).toMatchObject({
      order: 2,
      isActive: false,
      url: link.url.trim() + '&id=%2F',
    });
    expect(() => normalizeLinks(links, links[0].url)).toThrow();
    expect(() => normalizeLinks([...links, links[0]])).toThrow();
  });
});
