'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const PM = require('../runtime.js');
const root = path.join(__dirname, '..');
let pass = 0; const t = (name, fn) => { fn(); pass++; console.log('ok -', name); };
const at = async (name, fn) => { await fn(); pass++; console.log('ok -', name); };

(async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'agent-manifest.json')));
  const network = JSON.parse(fs.readFileSync(path.join(root, 'parcelmesh.network.json')));
  const links = JSON.parse(fs.readFileSync(path.join(root, 'links.json')));

  t('manifest schema fields (name/front_man/hocon, llm_router, peer policy)', () => {
    assert.deepStrictEqual(PM.validateManifest(manifest), []);
    assert.strictEqual(manifest.networks[0].name, 'parcelmesh');
    assert.strictEqual(manifest.peer_policy.mode, 'closed');
  });
  t('network definition valid, 5 agents, references resolve', () => {
    assert.deepStrictEqual(PM.validateNetwork(network), []);
    assert.strictEqual(network.tools.length, 5);
  });
  t('front_man exists in network', () =>
    assert.ok(network.tools.some(a => a.name === manifest.networks[0].front_man)));
  t('links.json shape', () => assert.strictEqual(links.version, 1));
  t('validator rejects duplicate agents / dangling refs', () => {
    const bad = JSON.parse(JSON.stringify(network));
    bad.tools.push(bad.tools[1]); bad.tools[0].tools.push('ghost_agent');
    const errs = PM.validateNetwork(bad);
    assert.ok(errs.some(e => e.includes('duplicate')) && errs.some(e => e.includes('ghost_agent')));
  });
  t('eta estimator: customs-hold scenario late, factors listed', () => {
    const r = PM.etaEstimator(PM.SCENARIOS['customs-hold'].parcel);
    assert.strictEqual(r.etaDays, 16.5); assert.strictEqual(r.onTime, false); assert.ok(r.factors.length >= 2);
  });
  t('anomaly detector: high risk with scan-gap + hold flags', () => {
    const r = PM.anomalyDetector(PM.SCENARIOS['customs-hold'].parcel);
    assert.strictEqual(r.level, 'high'); assert.ok(r.riskScore >= 60 && r.flags.length >= 2);
  });
  t('customs checker: missing battery_declaration for electronics', () => {
    const r = PM.customsDocChecker(PM.SCENARIOS['customs-hold'].parcel);
    assert.deepStrictEqual(r.missing, ['battery_declaration']); assert.strictEqual(r.complete, false);
  });
  t('reroute planner: expedite proposed, writes need confirmation', () => {
    const p = PM.SCENARIOS['customs-hold'].parcel;
    const r = PM.reroutePlanner(p, PM.etaEstimator(p), PM.anomalyDetector(p));
    assert.strictEqual(r.recommendation, 'expedite-next-hub');
    assert.ok(r.options[0].needsConfirmation);
  });
  t('runScenario on-track: verdict on track, full trace', () => {
    const r = PM.runScenario(PM.SCENARIOS['on-track'].parcel);
    assert.strictEqual(r.ok, true); assert.strictEqual(r.verdict, 'on track');
    assert.strictEqual(r.trace.length, 8);
  });
  t('runScenario customs-hold: exception verdict', () => {
    const r = PM.runScenario(PM.SCENARIOS['customs-hold'].parcel);
    assert.ok(r.verdict.startsWith('exception'));
  });
  t('runScenario lost-scan: address-fix option present', () => {
    const r = PM.runScenario(PM.SCENARIOS['lost-scan'].parcel);
    assert.ok(r.reroute.options.some(o => o.id === 'address-fix'));
  });
  t('invalid parcel fails closed', () => {
    const r = PM.runScenario({ id: 'X', lane: 'XX->YY', daysInTransit: 1, promisedDays: 2 });
    assert.strictEqual(r.ok, false); assert.ok(r.errors.length);
  });
  await at('peer loading refused for non-allowed origin (no fetch)', async () => {
    let fetched = false;
    const r = await PM.loadPeerNetwork('https://evil.example/transit', manifest, async () => true,
      async () => { fetched = true; });
    assert.strictEqual(r.ok, false); assert.strictEqual(fetched, false);
  });
  await at('peer loading: exact-name match + validation with mock fetch', async () => {
    const m2 = { ...manifest, allowed_peers: ['https://peer.example'] };
    const mock = async url => ({ ok: true, json: async () =>
      url.endsWith('agent-manifest.json')
        ? { networks: [{ name: 'transit', front_man: 'parcel_coordinator', hocon: './parcelmesh.network.json' }] }
        : network });
    const r = await PM.loadPeerNetwork('https://peer.example/transit', m2, async () => true, mock);
    assert.strictEqual(r.ok, true); assert.deepStrictEqual(r.privateContextSent, []);
    const miss = await PM.loadPeerNetwork('https://peer.example/other', m2, async () => true, mock);
    assert.strictEqual(miss.ok, false);
  });
  await at('BYOK explain: missing key is a clear setup error, no call', async () => {
    const r = await PM.explainWithLLM(PM.runScenario(PM.SCENARIOS['on-track'].parcel),
      { baseUrl: 'https://api.otari.ai/api/v1', model: 'alibaba/qwen3.8-flash', apiKey: '' },
      async () => { throw new Error('must not be called'); });
    assert.strictEqual(r.ok, false); assert.ok(r.error.includes('Missing API key'));
  });
  console.log('\n' + pass + ' tests passed');
})().catch(e => { console.error('FAIL:', e); process.exit(1); });
