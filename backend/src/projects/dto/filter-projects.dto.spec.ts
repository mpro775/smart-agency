import { ValidationPipe } from '@nestjs/common';
import { Types } from 'mongoose';
import { FilterProjectsDto } from './filter-projects.dto';

describe('project category filters', () => {
  const pipe = new ValidationPipe({
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  const id = new Types.ObjectId().toHexString();
  const parse = (categoryIds?: string) =>
    pipe.transform(
      { categoryIds, lang: 'ar', limit: '4' },
      { type: 'query', metatype: FilterProjectsDto },
    );

  it.each([undefined, id, `${id},${id}`])('accepts %s', async (value) => {
    await expect(parse(value)).resolves.toMatchObject({ limit: 4 });
  });

  it.each(['[object Object]', 'bad', `${id},bad`, `${id},`])(
    'rejects %s before querying MongoDB',
    async (value) => {
      await expect(parse(value)).rejects.toMatchObject({ status: 400 });
    },
  );
});
