const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual: equal } = require('node:util');
const m = require('mongoose');
const { BSON, ObjectId } = m.mongo;
const { plan, data, validate, hash } = require('./plan');
const dir = process.env.PORTFOLIO_RUNS || path.resolve('portfolio-runs');
function save(file, value) {
  fs.writeFileSync(path.join(dir, file), value, {
    flag: 'wx',
    mode: 0o600,
    flush: true,
  });
}
const read = (file) => fs.readFileSync(path.join(dir, file));
async function snapshot(db) {
  return Promise.all(
    ['projects', 'technologies', 'projectcategories'].map((name, i) =>
      db
        .collection(name)
        .find(
          {},
          {
            projection: [
              {},
              { name: 1 },
              { label: 1, labelEn: 1, value: 1, isActive: 1 },
            ][i],
          },
        )
        .sort({ _id: 1 })
        .toArray(),
    ),
  );
}
// MongoDB checks the whole current record atomically, including unmodeled fields.
const guard = (doc) => ({
  _id: doc._id,
  $expr: { $eq: ['$$ROOT', { $literal: doc }] },
});
function prepare({ slug, before, set }) {
  const now = new Date();
  if (!before)
    return {
      slug,
      before,
      after: {
        _id: new ObjectId(),
        ...set,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      },
    };
  const after = { ...before, seo: { ...before.seo }, updatedAt: now };
  for (const [k, v] of Object.entries(set)) {
    if (k.startsWith('seo.')) after.seo[k.slice(4)] = v;
    else after[k] = v;
  }
  return { slug, before, after, set: { ...set, updatedAt: now } };
}
function restore({ before, set }) {
  const $set = {},
    $unset = {};
  for (const k of Object.keys(set)) {
    const nested = k.startsWith('seo.');
    const field = nested && !before.seo ? 'seo' : k;
    const value = nested && before.seo ? before.seo[k.slice(4)] : before[field];
    if (value === undefined) $unset[field] = '';
    else $set[field] = value;
  }
  return { $set, ...(Object.keys($unset).length ? { $unset } : {}) };
}
async function execute(collection, entry, rollback) {
  const { before, after, set } = entry;
  if (!rollback) {
    if (!before) {
      await collection.insertOne(after);
      return 'CREATED';
    }
    return (await collection.updateOne(guard(before), { $set: set }))
      .matchedCount
      ? 'UPDATED'
      : 'CONFLICT';
  }
  const current = await collection.findOne({ _id: after._id });
  if (equal(current, before)) return 'UNCHANGED';
  if (!equal(current, after)) return 'CONFLICT';
  const ok = before
    ? (await collection.updateOne(guard(current), restore(entry))).matchedCount
    : (await collection.deleteOne(guard(current))).deletedCount;
  return ok ? 'RESTORED' : 'CONFLICT';
}
async function run(db, mode = 'dry-run', id, planner = plan) {
  if (!['dry-run', 'apply', 'rollback'].includes(mode))
    throw Error('Invalid mode');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const target = hash([db.databaseName, db.client.options.hosts.map(String)]);
  const runId = randomUUID();
  const projects = db.collection('projects');
  if (mode !== 'dry-run' && !/^[a-f0-9-]{36}$/.test(id ?? ''))
    throw Error('Run ID required');
  let entries;
  if (mode === 'rollback') {
    const backup = BSON.deserialize(read(id + '.bson'));
    if (backup.target !== target || backup.runId !== id)
      throw Error('Backup target mismatch');
    entries = backup.entries;
  } else {
    const state = await snapshot(db);
    const { changes, ...report } = planner(state);
    const fingerprint = hash([target, state, data, changes]);
    if (mode === 'dry-run') {
      const output = { runId, fingerprint, ...report };
      save(runId + '.json', JSON.stringify(output, null, 2));
      return output;
    }
    const previous = JSON.parse(read(id + '.json'));
    if (previous.fingerprint !== fingerprint || previous.runId !== id)
      throw Error('CONFLICT: snapshot changed, run dry-run again');
    if (report.rows.some((r) => r.action === 'CONFLICT'))
      throw Error('Resolve conflicts before applying');
    if (
      !(await projects.indexes()).some(
        (i) =>
          i.unique &&
          i.key.slug === 1 &&
          Object.keys(i.key).length === 1 &&
          !i.partialFilterExpression,
      )
    )
      throw Error('Unique slug index required');
    entries = changes.map(prepare);
    const bytes = BSON.serialize({ target, runId, planId: id, entries });
    save(runId + '.bson', bytes);
    if (!read(runId + '.bson').equals(bytes))
      throw Error('Backup verification failed');
    console.log('Backup ID', runId);
  }
  const rows = [];
  for (const entry of entries) {
    let action;
    try {
      action = await execute(projects, entry, mode === 'rollback');
    } catch (error) {
      action =
        error.code === 11000
          ? 'CONFLICT'
          : 'ERROR ' + (error.code ?? error.name);
    }
    rows.push({ slug: entry.slug, action });
  }
  const output = { runId, mode, source: id, rows };
  save(runId + '.json', JSON.stringify(output, null, 2));
  return output;
}
async function main() {
  const [, , command = 'dry-run', id] = process.argv;
  const review = ['review-dry-run', 'review-apply'].includes(command);
  const mode = review ? command.slice(7) : command;
  if (mode === 'validate') {
    data.forEach(validate);
    console.log('Validated', data.length);
    return;
  }
  if (!process.env.MONGODB_URI && fs.existsSync('.env'))
    process.loadEnvFile('.env');
  const db = await m
    .createConnection(process.env.MONGODB_URI, {
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 12000,
    })
    .asPromise();
  try {
    const planner = review ? require('./review-plan') : plan;
    const result = await run(db.db, mode, id, planner);
    console.log('Run ID', result.runId);
    console.table(
      result.rows.map(({ slug, action, error }) => ({ slug, action, error })),
    );
    if (result.rows.some((r) => /CONFLICT|ERROR/.test(r.action)))
      process.exitCode = 1;
  } finally {
    await db.close();
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(
      e.name,
      e.code ?? '',
      /^(CONFLICT|Invalid |Resolve |Unique |Backup |Run ID|BILINGUAL)/.test(
        e.message,
      )
        ? e.message
        : 'Check configuration, input and run ID',
    );
    process.exitCode = 1;
  });
module.exports = { run, snapshot };
