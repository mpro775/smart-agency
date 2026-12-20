require('reflect-metadata');
const m = require('mongoose');
const { createHash } = require('node:crypto');
const { plainToInstance } = require('class-transformer');
const { validateSync } = require('class-validator');
const { ProjectSchema } = require('../../dist/projects/schemas/project.schema');
const {
  CreateProjectDto,
} = require('../../dist/projects/dto/create-project.dto');
const {
  UpdateProjectDto,
} = require('../../dist/projects/dto/update-project.dto');
const {
  getMissingEnglishFields,
} = require('../../dist/common/localization/translation-completeness');
const Project = m.model('PortfolioValidation', ProjectSchema);
const { normalizeLinks } = require('../../dist/projects/project-links');
const data = require('./data.json');
const hash = (x) =>
  createHash('sha256').update(m.mongo.BSON.serialize({ x })).digest('hex');
const norm = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s.\-_\u200B-\u200F\uFEFFـ]+/gu, '');
const aliases = {
  garfana: 'grafana',
  qdrantdb: 'qdrant',
  nestjs: 'nest',
  nodejs: 'node',
  nextjs: 'next',
  reactjs: 'react',
  tailwindcss: 'tailwind',
  منصاتsaas: 'saas',
  saasplatforms: 'saas',
};
const key = (s) => aliases[norm(s)] ?? norm(s);
function domain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
function match(item, projects) {
  const { slug, existingSlug, existingId, projectUrl, content } = item;
  const names = [
    content.title,
    content.titleEn,
    slug,
    ...(item.names ?? []),
  ].map(norm);
  const hits = projects.filter(
    (x) =>
      String(x._id) === existingId ||
      [existingSlug, slug].filter(Boolean).includes(x.slug?.toLowerCase()) ||
      (domain(projectUrl) && domain(x.projectUrl) === domain(projectUrl)) ||
      [x.title, x.titleEn].some((t) => names.includes(norm(t))),
  );
  if (hits.length > 1) throw Error('Multiple identity matches');
  const old = hits[0];
  if (existingId && (!old || String(old._id) !== existingId))
    throw Error('Export identity mismatch');
  if (
    old &&
    String(old._id) !== existingId &&
    ![slug, existingSlug].includes(old.slug) &&
    !(domain(projectUrl) && domain(projectUrl) === domain(old.projectUrl))
  )
    throw Error('Name-only match');
  return old;
}
function resolve(labels, docs, prior = [], category = false) {
  const ids = new Map(),
    unresolved = [],
    names = [];
  for (const id of prior) {
    const found = docs.find((d) => String(d._id) === String(id));
    if (!found)
      unresolved.push({ name: String(id), reason: 'dangling relationship' });
    else ids.set(String(id), found);
  }
  for (const name of labels) {
    const matches = docs.filter((d) =>
      (category ? [d.label, d.labelEn, d.value] : [d.name]).some(
        (v) => key(v) === key(name),
      ),
    );
    if (matches.length !== 1 || matches[0].isActive === false)
      unresolved.push({
        name,
        reason:
          matches.length > 1
            ? 'ambiguous'
            : matches.length
              ? 'inactive'
              : 'missing',
      });
    else ids.set(String(matches[0]._id), matches[0]);
  }
  for (const d of ids.values())
    names.push((category ? d.label || d.labelEn || d.value : d.name).trim());
  return { ids: [...ids.values()].map((d) => d._id), names, unresolved };
}
function check(doc, update) {
  const missing = getMissingEnglishFields('project', doc);
  if (missing.length)
    throw Error('BILINGUAL_CONTENT_INCOMPLETE ' + missing.join(','));
  const dto = plainToInstance(
    update ? UpdateProjectDto : CreateProjectDto,
    JSON.parse(JSON.stringify(doc)),
  );
  const errors = validateSync(dto);
  if (errors.length)
    throw Error('DTO: ' + errors.map((e) => e.property).join(','));
  if (doc.additionalLinks !== undefined)
    doc.additionalLinks = normalizeLinks(dto.additionalLinks, dto.projectUrl);
  if (new Project(doc).validateSync())
    throw Error('Project schema validation failed');
}
function validate(item) {
  const {
    slug,
    content: c,
    technologyNames,
    categoryLabels,
    projectUrl,
  } = item;
  const nonblank = (x) => typeof x === 'string' && !!x.trim();
  const list = (x) => Array.isArray(x) && x.length && x.every(nonblank);
  if (
    !nonblank(slug) ||
    !/^[a-z0-9-]+$/.test(slug) ||
    !list(technologyNames) ||
    !list(categoryLabels) ||
    !list(c.features) ||
    !list(c.featuresEn) ||
    c.features.length !== c.featuresEn.length ||
    !list(c.seo.keywords) ||
    !list(c.seo.keywordsEn) ||
    c.seo.keywords.length !== c.seo.keywordsEn.length ||
    ![
      c.title,
      c.summary,
      c.challenge,
      c.solution,
      c.industry,
      c.seo.metaTitle,
      c.seo.metaDescription,
    ].every(nonblank) ||
    ![c.stats, c.results].every(
      (a) =>
        Array.isArray(a) &&
        a.length &&
        a.every((r) => nonblank(r.label) && nonblank(r.value)),
    )
  )
    throw Error('Invalid or incomplete content');
  if (
    ['statsEn', 'resultsEn', 'seoEn'].some((k) => k in c) ||
    Object.keys(c).some(
      (k) =>
        ![
          'title',
          'summary',
          'industry',
          'challenge',
          'solution',
          'features',
          'stats',
          'results',
          'seo',
        ].includes(k.replace(/En$/, '')),
    ) ||
    Object.keys(c.seo).some(
      (k) =>
        !['metaTitle', 'metaDescription', 'keywords'].includes(
          k.replace(/En$/, ''),
        ),
    )
  )
    throw Error('Unexpected field');
  check(
    { ...c, slug, projectUrl, additionalLinks: item.additionalLinks },
    false,
  );
}
function plan([projects, technologies, categories], items = data) {
  let order = Math.max(0, ...projects.map((x) => x.sortOrder ?? 0));
  const rows = [],
    changes = [];
  for (const item of items) {
    const row = { incoming: item?.slug, action: 'CONFLICT' };
    rows.push(row);
    try {
      validate(item);
      if (items.filter((i) => i?.slug === item.slug).length !== 1)
        throw Error('Duplicate input');
      const old = match(item, projects);
      const slug = old?.slug ?? item.slug;
      Object.assign(row, { previous: old?.slug ?? null, slug });
      const t = resolve(item.technologyNames, technologies, old?.technologies);
      const k = resolve(
        item.categoryLabels,
        categories,
        old?.categoryIds,
        true,
      );
      Object.assign(row, {
        technologies: t.names,
        categories: k.names,
        unresolvedTechnologies: t.unresolved,
        unresolvedCategories: k.unresolved,
      });
      if (t.unresolved.length || k.unresolved.length)
        throw Error('Unresolved relationships');
      const { seo, ...fields } = item.content;
      const desired = { ...fields, technologies: t.ids, categoryIds: k.ids };
      if (item.additionalLinks !== undefined)
        desired.additionalLinks = item.additionalLinks;
      if (item.projectUrl) desired.projectUrl = item.projectUrl;
      if (!old?.year && item.year) desired.year = item.year;
      const merged = {
        ...(old ?? {
          slug,
          sortOrder: ++order,
          featuredOrder: 0,
          isPublished: false,
          isFeatured: false,
          images: { cover: '', gallery: [] },
          projectUrl: '',
        }),
        ...desired,
        seo: { ...old?.seo, ...seo },
      };
      check(merged, !!old);
      if (desired.additionalLinks !== undefined)
        desired.additionalLinks = merged.additionalLinks;
      const set = {};
      if (old) {
        for (const [name, v] of Object.entries(desired))
          if (hash(old[name]) !== hash(v)) set[name] = v;
        for (const [name, v] of Object.entries(seo))
          if (hash(old.seo?.[name]) !== hash(v)) set['seo.' + name] = v;
      } else Object.assign(set, merged);
      Object.assign(row, {
        action: !old
          ? 'CREATE'
          : Object.keys(set).length
            ? 'UPDATE'
            : 'UNCHANGED',
        fields: Object.keys(set),
        projectUrl: merged.projectUrl,
        additionalLinks: merged.additionalLinks ?? [],
        sortOrder: merged.sortOrder,
        published: merged.isPublished,
        featured: merged.isFeatured,
        cover: !!merged.images?.cover,
        gallery: merged.images?.gallery?.length ?? 0,
        logo: !!merged.clientLogo,
        video: !!merged.videoUrl,
        translation: 'complete',
        seo: 'complete',
      });
      if (row.action !== 'UNCHANGED')
        changes.push({ slug, before: old ?? null, set });
    } catch (e) {
      row.error = e.message;
    }
  }
  for (const row of rows)
    if (row.slug && rows.some((r) => r !== row && r.slug === row.slug)) {
      row.action = 'CONFLICT';
      row.error = 'Shared target';
    }
  return {
    total: projects.length,
    expected:
      projects.length + rows.filter((r) => r.action === 'CREATE').length,
    rows,
    changes: changes.filter(
      (c) => !rows.some((r) => r.slug === c.slug && r.action === 'CONFLICT'),
    ),
  };
}
module.exports = { check, plan, validate, resolve, match, hash, data };
