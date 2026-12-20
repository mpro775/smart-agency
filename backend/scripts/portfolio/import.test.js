const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const m = require('mongoose');
const { randomUUID } = require('node:crypto');
process.env.PORTFOLIO_RUNS = 'portfolio-runs/test-' + randomUUID();
const { run, snapshot } = require('./import');
const { data, plan, resolve, validate, match } = require('./plan');
const { ProjectsService } = require('../../dist/projects/projects.service');
const { ProjectSchema } = require('../../dist/projects/schemas/project.schema');
const {
  TechnologySchema,
} = require('../../dist/technologies/schemas/technology.schema');
const {
  ProjectCategorySchema,
} = require('../../dist/project-categories/schemas/project-category.schema');
const oid = () => new m.Types.ObjectId();
function fixtures() {
  if (process.env.PORTFOLIO_FIXTURE)
    return m.mongo.BSON.EJSON.parse(
      fs.readFileSync(process.env.PORTFOLIO_FIXTURE, 'utf8'),
    );
  const docs = data
    .filter((x) => x.existingId)
    .map((x) => ({
      _id: new m.Types.ObjectId(x.existingId),
      slug: x.existingSlug,
      images: { cover: 'cover', gallery: ['img'] },
      clientLogo: 'logo',
      sortOrder: 17,
      isPublished: true,
      isFeatured: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
  for (let i = 0; i < 11; i++) docs.push({ _id: oid(), slug: 'other-' + i });
  return [
    docs,
    ...['technologyNames', 'categoryLabels'].map((k) =>
      [...new Set(data.flatMap((d) => d[k]))].map((name) => ({
        _id: oid(),
        name,
        label: name,
      })),
    ),
  ];
}
test('names, aliases, missing and ambiguous relations', () => {
  for (const [a, b] of [
    ['Garfana', 'Grafana'],
    [' Qdrant db', 'qdrant'],
    ['RabbitMQ ', 'rabbitmq'],
    ['WebSocket ', 'WebSocket'],
    ['Node.js', 'Node JS'],
  ]) {
    const x = { _id: oid(), name: b };
    assert.deepEqual(resolve([a, b], [x]).ids, [x._id]);
    assert.equal(
      resolve([a], [x, { ...x, _id: oid() }]).unresolved[0].reason,
      'ambiguous',
    );
  }
  assert.equal(
    resolve(['منصات SaaS'], [{ value: 'saas', _id: oid() }], [], true).ids
      .length,
    1,
  );
  assert.equal(resolve(['missing'], []).unresolved.length, 1);
  assert.throws(() =>
    match(data[4], [{ title: data[4].content.title, slug: 'other' }]),
  );
  assert.throws(() => match(data[0], [{ slug: data[0].slug, _id: oid() }]));
});
test('invalid input, SEO, translations, duplicate inputs and missing links', () => {
  for (const patch of [
    { title: '' },
    { featuresEn: [] },
    { seo: {} },
    { stats: [{ label: 'a', value: '1' }] },
    { results: [{ label: 'a', value: 'a' }] },
  ])
    assert.throws(() =>
      validate({ ...data[0], content: { ...data[0].content, ...patch } }),
    );
  assert.throws(() => validate(null));
  assert.equal(plan(fixtures(), [data[4], data[4]]).changes.length, 0);
  assert.equal(plan([[], [], []], [data[4]]).rows[0].action, 'CONFLICT');
});
test('optional project links in JSON preview and writes', () => {
  const item = data[4];
  const link = {
    type: 'app_store',
    label: ' تطبيق ',
    url: 'https://apps.apple.com/app/123',
  };
  const preview = (additionalLinks) =>
    plan(fixtures(), [{ ...item, additionalLinks }]);
  assert.equal(preview(undefined).changes[0].set.additionalLinks, undefined);
  const result = preview([link]);
  assert.deepEqual(result.rows[0].additionalLinks, [
    { ...link, label: 'تطبيق', order: 1, isActive: true },
  ]);
  assert.deepEqual(
    result.changes[0].set.additionalLinks,
    result.rows[0].additionalLinks,
  );
  assert.equal(preview([link, link]).rows[0].action, 'CONFLICT');
});

test('project link lifecycle, visibility and projections', async (t) => {
  const c = await m
    .createConnection(
      'mongodb://127.0.0.1:37641/links_' + randomUUID().replaceAll('-', ''),
      { serverSelectionTimeoutMS: 4000 },
    )
    .asPromise();
  t.after(() => c.close());
  const model = c.model('Project', ProjectSchema);
  c.model('Technology', TechnologySchema);
  const service = new ProjectsService(
    model,
    c.model('ProjectCategory', ProjectCategorySchema),
  );
  const primary = 'https://example.org/';
  const base = {
    ...data[0].content,
    slug: 'links',
    isPublished: true,
    isFeatured: true,
  };
  const links = ['google_play', 'google_play', 'app_store', 'app_store'].map(
    (type, i) => ({
      type,
      label: 'تطبيق ' + i,
      url: 'https://example.org/app?id=' + i,
      order: 4 - i,
      isActive: i !== 1,
    }),
  );
  const doc = await service.create({ ...base, additionalLinks: links });
  const id = String(doc._id);
  const read = async () => (await service.findPublicById(id)).additionalLinks;
  assert.deepEqual(
    (await read()).map((l) => l.order),
    [1, 2, 4],
  );
  assert.deepEqual(
    (await service.findBySlug(base.slug)).additionalLinks,
    await read(),
  );
  assert.equal((await service.findOne(id)).additionalLinks.length, 4);
  assert.equal(
    (await service.findFeatured())[0].toObject().additionalLinks,
    undefined,
  );
  assert.equal((await service.findAll({})).items[0].additionalLinks, undefined);
  await assert.rejects(service.update(id, { projectUrl: links[0].url }), {
    status: 400,
  });
  await service.update(id, { projectUrl: primary });
  await assert.rejects(
    service.update(id, { additionalLinks: [{ ...links[0], url: primary }] }),
    { status: 400 },
  );
  await service.update(id, { additionalLinks: links.slice(0, 2) });
  await service.update(id, { year: '2026' });
  assert.deepEqual(await read(), [links[0]]);
  links[1].isActive = true;
  links[1].label = 'تعديل';
  await service.update(id, { additionalLinks: links.slice(0, 2) });
  assert.deepEqual(await read(), [links[1], links[0]]);
  await service.update(id, { additionalLinks: [links[1]], projectUrl: null });
  assert.deepEqual(await read(), [links[1]]);
  assert.equal((await service.findOne(id)).projectUrl, undefined);
  await service.update(id, { additionalLinks: [], projectUrl: primary });
  assert.deepEqual(await read(), []);
  await model.collection.updateOne(
    { _id: doc._id },
    { $unset: { additionalLinks: 1 } },
  );
  assert.deepEqual(await read(), []);
});

test('standalone MongoDB import, API reads, conflict guards and recovery', async (t) => {
  // Deliberately independent of MONGODB_URI. Use a fresh namespace for every test.
  const c = await m
    .createConnection(
      'mongodb://127.0.0.1:37641/portfolio_test_' +
        randomUUID().replaceAll('-', ''),
      { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 4000 },
    )
    .asPromise();
  t.after(() => c.close());
  const db = c.db,
    projects = db.collection('projects');
  const source = fixtures();
  for (const [i, name] of [
    'projects',
    'technologies',
    'projectcategories',
  ].entries())
    await db.collection(name).insertMany(source[i]);
  await projects.createIndex({ slug: 1 }, { unique: true });
  const before = await snapshot(db);
  const dry = await run(db);
  assert.deepEqual(await snapshot(db), before);
  assert.deepEqual(
    dry.rows.map((x) => x.action),
    [...Array(4).fill('UPDATE'), ...Array(3).fill('CREATE')],
  );
  const filter = { slug: data[0].existingSlug };
  await projects.updateOne(filter, { $set: { manual: true } });
  await assert.rejects(run(db, 'apply', dry.runId), /CONFLICT/);
  await projects.updateOne(filter, { $unset: { manual: 1 } });
  const applied = await run(db, 'apply', dry.runId);
  assert.deepEqual(
    applied.rows.map((x) => x.action),
    [...Array(4).fill('UPDATED'), ...Array(3).fill('CREATED')],
  );
  const after = await snapshot(db);
  assert.equal(after[0].length, 18);
  for (const old of before[0]) {
    const doc = after[0].find((d) => d._id.equals(old._id));
    if (!data.some((x) => x.existingSlug === old.slug)) {
      assert.deepEqual(doc, old);
      continue;
    }
    for (const key of [
      '_id',
      'slug',
      'createdAt',
      'images',
      'clientLogo',
      'videoUrl',
      'clientName',
      'clientNameEn',
      'duration',
      'sortOrder',
      'featuredOrder',
      'isPublished',
      'isFeatured',
    ])
      assert.deepEqual(doc[key], old[key]);
    for (const k of ['technologies', 'categoryIds'])
      for (const id of old[k] ?? [])
        assert.ok(doc[k].some((v) => v.equals(id)));
  }
  const service = new ProjectsService(
    c.model('Project', ProjectSchema),
    c.model('ProjectCategory', ProjectCategorySchema),
  );
  c.model('Technology', TechnologySchema);
  const {
    ProjectsController,
  } = require('../../dist/projects/projects.controller');
  const controller = new ProjectsController(service);
  const admin = await controller.findAllAdmin({ limit: 50 });
  const publicList = await controller.findAll({ limit: 50 });
  assert.equal(admin.items.length, 18);
  for (const item of data) {
    const slug = item.existingSlug ?? item.slug;
    const doc = admin.items.find((x) => x.slug === slug);
    const detail = await controller.findOneAdmin(String(doc._id));
    assert.equal(detail.projectUrl, item.projectUrl);
    if (process.env.PORTFOLIO_FORM_SCHEMA) {
      const form = JSON.parse(JSON.stringify(detail));
      for (const k of ['features', 'featuresEn'])
        form[k] = form[k].map((value) => ({ value }));
      for (const k of ['technologies', 'categoryIds'])
        form[k] = form[k].map((x) => x._id);
      require(process.env.PORTFOLIO_FORM_SCHEMA).parse(form);
    }
    assert.ok(doc.technologies.length && doc.categoryIds.length);
    assert.equal(doc.features.length, doc.featuresEn.length);
    assert.equal(doc.seo.metaTitleEn, item.content.seo.metaTitleEn);
    if (item.existingSlug)
      assert.equal(
        (await controller.findBySlug(slug)).title,
        item.content.title,
      );
    else {
      assert.equal(doc.isPublished, false);
      assert.equal(doc.isFeatured, false);
      assert.ok(!publicList.items.some((x) => x.slug === slug));
      await assert.rejects(controller.findBySlug(slug), { status: 404 });
    }
  }
  const repeat = await run(db);
  assert.ok(repeat.rows.every((x) => x.action === 'UNCHANGED'));
  assert.equal((await run(db, 'apply', repeat.runId)).rows.length, 0);
  assert.deepEqual(await snapshot(db), after);
  for (const slug of [filter.slug, 'wamadat'])
    await projects.updateOne({ slug }, { $set: { manual: true } });
  const rollback = await run(db, 'rollback', applied.runId);
  assert.equal(rollback.rows.filter((x) => x.action === 'CONFLICT').length, 2);
  assert.equal(await projects.countDocuments({ manual: true }), 2);
  for (const slug of [filter.slug, 'wamadat'])
    await projects.updateOne({ slug }, { $unset: { manual: 1 } });
  await run(db, 'rollback', applied.runId);
  assert.deepEqual(await snapshot(db), before);
});

test('portfolio review changes only editorial and display fields, then rolls back', async (t) => {
  const review = require('./review-plan');
  const edits = require('./review.json');
  const c = await m
    .createConnection(
      'mongodb://127.0.0.1:37641/review_' + randomUUID().replaceAll('-', ''),
      { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 4000 },
    )
    .asPromise();
  t.after(() => c.close());
  const db = c.db,
    projects = db.collection('projects');
  const docs = edits.map(({ slug }, i) => ({
    ...data[0].content,
    slug,
    title: 'قبل',
    clientNameEn: 'Example',
    isPublished: ![1, 4, 6, 11].includes(i),
    images: { cover: 'cover', gallery: ['photo'] },
    sortOrder: 0,
    updatedAt: new Date(),
  }));
  await projects.insertMany(docs);
  await projects.createIndex({ slug: 1 }, { unique: true });
  const before = await snapshot(db);
  assert.throws(() => review([docs.slice(1)]));
  assert.equal(
    review(
      [docs],
      edits.map((x, i) => (i ? x : { ...x, isPublished: true })),
    ).rows[0].action,
    'CONFLICT',
  );
  const dry = await run(db, 'dry-run', undefined, review);
  assert.equal(dry.rows.filter((r) => r.action === 'UPDATE').length, 18);
  const applied = await run(db, 'apply', dry.runId, review);
  assert.ok(applied.rows.every((r) => r.action === 'UPDATED'));
  assert.equal(review(await snapshot(db)).changes.length, 0);
  const ordered = await projects.find().sort({ sortOrder: 1 }).toArray();
  assert.deepEqual(
    ordered.map((x) => x.slug),
    edits.map((x) => x.slug),
  );
  assert.deepEqual(
    ordered.filter((x) => x.isFeatured).map((x) => x.sortOrder),
    [1, 3, 4, 6, 8, 9],
  );
  for (const [i, x] of ordered.entries()) {
    assert.equal(x.isPublished, docs[i].isPublished);
    assert.deepEqual(x.images, docs[i].images);
  }
  await run(db, 'rollback', applied.runId);
  assert.deepEqual(await snapshot(db), before);
});
