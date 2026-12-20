const { check, hash } = require('./plan');
const edits = require('./review.json');
const allowed = new Set([
  'title',
  'titleEn',
  'summary',
  'summaryEn',
  'solution',
  'solutionEn',
  'challenge',
  'challengeEn',
  'features',
  'featuresEn',
  'stats',
  'results',
  'clientName',
  'clientNameEn',
  'industry',
  'industryEn',
  'isFeatured',
  'featuredOrder',
  'sortOrder',
]);
const seoKeys = new Set([
  'keywords',
  'keywordsEn',
  'metaTitle',
  'metaTitleEn',
  'metaDescription',
  'metaDescriptionEn',
]);

// Update only the reviewed portfolio. Missing slugs must never turn into inserts.
module.exports = function review([projects], items = edits) {
  const rows = [],
    changes = [];
  const used = new Set();
  if (
    projects.length !== 18 ||
    items.length !== 18 ||
    new Set(items.map((x) => x.slug)).size !== 18
  )
    throw Error('CONFLICT: unexpected portfolio scope');
  for (const [index, { slug, seo = {}, ...fields }] of items.entries()) {
    const before = projects.find((x) => x.slug === slug);
    const row = { slug, action: 'CONFLICT' };
    rows.push(row);
    try {
      if (
        !before ||
        fields.sortOrder !== index + 1 ||
        Object.keys(fields).some((k) => !allowed.has(k)) ||
        Object.keys(seo).some((k) => !seoKeys.has(k))
      )
        throw Error('Invalid target or field');
      const rank = fields.featuredOrder;
      if (
        !Number.isInteger(rank) ||
        rank < 0 ||
        rank > 6 ||
        fields.isFeatured !== rank > 0 ||
        (rank &&
          (!before.isPublished || !before.images?.cover || used.has(rank)))
      )
        throw Error('Invalid featured order or unavailable project');
      if (rank) used.add(rank);
      const merged = { ...before, ...fields, seo: { ...before.seo, ...seo } };
      if (
        ![fields.title, fields.titleEn, fields.summary, fields.summaryEn].every(
          (x) => x?.trim(),
        ) ||
        merged.features.length !== merged.featuresEn.length ||
        !merged.seo.keywords.length ||
        !merged.seo.keywordsEn.length
      )
        throw Error('Incomplete bilingual content');
      check(merged, true);
      const set = {};
      for (const [k, v] of Object.entries(fields))
        if (hash(before[k]) !== hash(v)) set[k] = v;
      for (const [k, v] of Object.entries(seo))
        if (hash(before.seo?.[k]) !== hash(v)) set['seo.' + k] = v;
      Object.assign(row, {
        fields: Object.keys(set),
        sortOrder: fields.sortOrder,
        featuredOrder: rank,
        published: before.isPublished,
        action: Object.keys(set).length ? 'UPDATE' : 'UNCHANGED',
      });
      if (row.action === 'UPDATE') changes.push({ slug, before, set });
    } catch (e) {
      row.error = e.message;
    }
  }
  if (used.size !== 6 && !rows.some((r) => r.action === 'CONFLICT'))
    throw Error('CONFLICT: expected six featured projects');
  return { total: projects.length, expected: projects.length, rows, changes };
};
