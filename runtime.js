/* ParcelMesh browser runtime — Open Agentic Web MVP Profile 0.3 (subset, deterministic core).
   Runs the published agent network in the browser. No server, no key required for the core.
   Optional BYOK: visitor-supplied OpenAI-compatible router; key is sent only to that router,
   never placed in URLs, traces, manifests, prompts to peers, or peer requests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ParcelMesh = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LIMITS = { maxSteps: 12, maxAgents: 8, timeoutMs: 8000 };

  const LANES = { // labelled synthetic lane baselines (days), not live carrier data
    'CN->US': { base: 9, customs: 2 }, 'CN->EU': { base: 11, customs: 2 },
    'CN->GB': { base: 10, customs: 1.5 }, 'CN->AU': { base: 8, customs: 1 },
    'CN->JP': { base: 4, customs: 0.5 }, 'CN->AE': { base: 7, customs: 1.5 }
  };
  const REQUIRED_DOCS = {
    general: ['commercial_invoice', 'packing_list'],
    electronics: ['commercial_invoice', 'packing_list', 'battery_declaration'],
    cosmetics: ['commercial_invoice', 'packing_list', 'ingredients_list'],
    food: ['commercial_invoice', 'packing_list', 'health_certificate']
  };

  function validateParcel(p) {
    const errors = [];
    if (!p || typeof p !== 'object') return ['parcel must be an object'];
    if (!p.id || typeof p.id !== 'string') errors.push('id (string) required');
    if (!LANES[p.lane]) errors.push('lane must be one of ' + Object.keys(LANES).join(', '));
    if (!(p.daysInTransit >= 0)) errors.push('daysInTransit must be >= 0');
    if (!(p.promisedDays > 0)) errors.push('promisedDays must be > 0');
    if (p.lastScanHoursAgo != null && !(p.lastScanHoursAgo >= 0)) errors.push('lastScanHoursAgo must be >= 0');
    return errors;
  }

  function etaEstimator(p) {
    const lane = LANES[p.lane];
    const factors = [];
    let eta = lane.base + lane.customs;
    if (p.congestion === 'high') { eta += 2.5; factors.push('hub congestion +2.5d'); }
    if (p.congestion === 'medium') { eta += 1; factors.push('hub congestion +1d'); }
    if (p.customsHold) { eta += 3; factors.push('customs hold +3d'); }
    if (p.weather === 'severe') { eta += 1.5; factors.push('severe weather +1.5d'); }
    eta = Math.round(eta * 10) / 10;
    const remaining = Math.max(0, Math.round((eta - p.daysInTransit) * 10) / 10);
    const lateBy = Math.round((eta - p.promisedDays) * 10) / 10;
    return { agent: 'eta_estimator', etaDays: eta, remainingDays: remaining, lateByDays: lateBy,
      onTime: lateBy <= 0, confidence: p.lastScanHoursAgo > 72 ? 0.55 : 0.85, factors,
      basis: 'synthetic lane baseline ' + p.lane + ' (demo data, not a live carrier quote)' };
  }

  function anomalyDetector(p) {
    const flags = []; let score = 0;
    if (p.lastScanHoursAgo > 72) { flags.push('no scan for ' + p.lastScanHoursAgo + 'h (>72h)'); score += 40; }
    else if (p.lastScanHoursAgo > 36) { flags.push('scan gap ' + p.lastScanHoursAgo + 'h'); score += 18; }
    if (p.customsHold) { flags.push('customs hold'); score += 30; }
    if (p.addressIssue) { flags.push('address issue reported'); score += 25; }
    if (p.daysInTransit > p.promisedDays) { flags.push('already past promised date'); score += 20; }
    if (p.weightMismatchKg && Math.abs(p.weightMismatchKg) > 0.5) { flags.push('weight mismatch ' + p.weightMismatchKg + 'kg'); score += 15; }
    score = Math.min(100, score);
    return { agent: 'anomaly_detector', riskScore: score,
      level: score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low', flags };
  }

  function customsDocChecker(p) {
    const required = REQUIRED_DOCS[p.category] || REQUIRED_DOCS.general;
    const have = p.documents || [];
    const missing = required.filter(d => !have.includes(d));
    return { agent: 'customs_doc_checker', category: p.category || 'general',
      required, missing, complete: missing.length === 0,
      action: missing.length ? 'Request missing document(s) from shipper before customs release: ' + missing.join(', ')
                              : 'Document set complete for declared category.' };
  }

  function reroutePlanner(p, eta, anomaly) {
    const options = [];
    if (anomaly.level === 'high' || eta.lateByDays > 2)
      options.push({ id: 'expedite-next-hub', label: 'Expedite at next hub (priority sort + next flight)', savesDays: 2, costUsd: 18, needsConfirmation: true });
    if (p.congestion === 'high')
      options.push({ id: 'alternate-gateway', label: 'Reroute via alternate gateway hub', savesDays: 1.5, costUsd: 9, needsConfirmation: true });
    if (p.addressIssue)
      options.push({ id: 'address-fix', label: 'Hold at depot, contact recipient to fix address', savesDays: 0, costUsd: 0, needsConfirmation: true });
    options.push({ id: 'monitor', label: 'Monitor only — recheck in 24h', savesDays: 0, costUsd: 0, needsConfirmation: false });
    return { agent: 'reroute_planner', options,
      recommendation: options[0].id,
      note: 'Write actions are proposals only; the runtime requires explicit user confirmation before any (simulated) execution.' };
  }

  /* Front agent: parcel_coordinator. Orchestrates sub-agents, records an observable trace
     (no secrets), enforces step budget, fails closed on invalid input. */
  function runScenario(parcel, opts) {
    opts = opts || {};
    const errors = validateParcel(parcel);
    if (errors.length) return { ok: false, errors, trace: [{ from: 'parcel_coordinator', type: 'error', message: errors.join('; ') }] };
    const trace = []; let step = 0;
    const call = (to, fn, input) => {
      if (++step > LIMITS.maxSteps) throw new Error('step budget exceeded');
      trace.push({ step, from: 'parcel_coordinator', to, type: 'call', input: summarize(input) });
      const out = fn();
      trace.push({ step, from: to, to: 'parcel_coordinator', type: 'result', output: summarize(out) });
      return out;
    };
    const eta = call('eta_estimator', () => etaEstimator(parcel), parcel);
    const anomaly = call('anomaly_detector', () => anomalyDetector(parcel), parcel);
    const docs = call('customs_doc_checker', () => customsDocChecker(parcel), parcel);
    const reroute = call('reroute_planner', () => reroutePlanner(parcel, eta, anomaly), { eta, anomaly });
    const verdict = anomaly.level === 'high' || !docs.complete ? 'exception — act now'
      : eta.onTime ? 'on track' : 'at risk of late delivery';
    return { ok: true, network: 'parcelmesh', frontMan: 'parcel_coordinator', parcelId: parcel.id,
      verdict, eta, anomaly, docs, reroute, trace,
      dataLabel: 'Synthetic demo scenario — not live shipment data.' };
  }
  function summarize(o) { const s = JSON.stringify(o); return s.length > 220 ? s.slice(0, 220) + '…' : s; }

  /* Validate a published network definition against MVP 0.3 §2.1 minimum content. */
  function validateNetwork(net) {
    const errors = [];
    if (!net || !net.metadata || !net.metadata.description) errors.push('metadata.description required');
    if (!Array.isArray(net && net.tools) || !net.tools.length) errors.push('tools[] agent array required');
    const names = new Set();
    (net.tools || []).forEach(a => {
      if (!a.name) errors.push('agent missing name');
      if (names.has(a.name)) errors.push('duplicate agent: ' + a.name);
      names.add(a.name);
      if (!a.function || !a.function.description) errors.push(a.name + ': function.description required');
      if (!a.function || !a.function.parameters) errors.push(a.name + ': function.parameters (JSON Schema) required');
      if (!a.instructions) errors.push(a.name + ': instructions required');
      if (!Array.isArray(a.tools)) errors.push(a.name + ': tools[] required (may be empty)');
    });
    (net.tools || []).forEach(a => (a.tools || []).forEach(t => {
      if (typeof t === 'string' && !t.startsWith('http') && !names.has(t))
        errors.push(a.name + ' references unknown agent: ' + t);
    }));
    return errors;
  }
  function validateManifest(m) {
    const errors = [];
    if (!m || !Array.isArray(m.networks) || !m.networks.length) errors.push('networks[] required');
    (m && m.networks || []).forEach(n => {
      ['name', 'front_man', 'hocon'].forEach(k => { if (!n[k]) errors.push('network missing ' + k); });
    });
    if (!m || !m.llm_router) errors.push('llm_router metadata required');
    if (!m || !(m.allowed_peers || m.peer_policy)) errors.push('peer policy (allowed_peers / peer_policy) required');
    return errors;
  }

  /* Peer loading (MVP §3.2): exact network-name match, consent before contact,
     allowed_peers enforced unless peer_policy.mode === 'open', no private context by default. */
  async function loadPeerNetwork(peerUrl, manifest, consent, fetchFn) {
    const u = new URL(peerUrl);
    const name = u.pathname.split('/').filter(Boolean).pop();
    const base = peerUrl.slice(0, peerUrl.length - name.length);
    const allowed = (manifest && manifest.allowed_peers) || [];
    const open = manifest && manifest.peer_policy && manifest.peer_policy.mode === 'open';
    if (!open && !allowed.includes(u.origin))
      return { ok: false, error: 'origin not in allowed_peers: ' + u.origin };
    if (consent && !(await consent(u.origin, 'Fetch agent manifest + network definition for "' + name + '"')))
      return { ok: false, error: 'user declined contact with ' + u.origin };
    const f = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) return { ok: false, error: 'no fetch available' };
    const mRes = await f(base + 'agent-manifest.json', { credentials: 'omit' });
    if (!mRes.ok) return { ok: false, error: 'manifest fetch failed: HTTP ' + mRes.status };
    const peerManifest = await mRes.json();
    const entry = (peerManifest.networks || []).find(n => n.name === name);
    if (!entry) return { ok: false, error: 'no exact network named "' + name + '" at peer (fail closed)' };
    const nRes = await f(new URL(entry.hocon, base).href, { credentials: 'omit' });
    if (!nRes.ok) return { ok: false, error: 'network fetch failed: HTTP ' + nRes.status };
    const network = await nRes.json();
    const errs = validateNetwork(network);
    if (errs.length) return { ok: false, error: 'peer network invalid: ' + errs.join('; ') };
    return { ok: true, entry, network, privateContextSent: [] };
  }

  /* Optional BYOK explanation via any OpenAI-compatible router (e.g. hosted Otari).
     Deterministic result is computed first; the LLM only narrates it. */
  async function explainWithLLM(result, cfg, fetchFn) {
    if (!cfg || !cfg.baseUrl || !cfg.model) return { ok: false, error: 'Configure a router base URL and model first.' };
    if (!cfg.apiKey) return { ok: false, error: 'Missing API key — add your own key in AI model settings (BYOK).' };
    const f = fetchFn || fetch;
    const res = await f(cfg.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.apiKey },
      body: JSON.stringify({ model: cfg.model, messages: [
        { role: 'system', content: 'Explain this parcel exception result in plain language. Use only the JSON given; it is synthetic demo data.' },
        { role: 'user', content: JSON.stringify({ verdict: result.verdict, eta: result.eta, anomaly: result.anomaly, docs: result.docs, reroute: result.reroute }) }
      ] })
    });
    if (!res.ok) return { ok: false, error: 'Router returned HTTP ' + res.status };
    const data = await res.json();
    return { ok: true, text: data.choices && data.choices[0] && data.choices[0].message.content };
  }

  const SCENARIOS = {
    'on-track': { label: 'On track — CN→JP cosmetics', parcel: { id: 'PM-DEMO-001', lane: 'CN->JP', category: 'cosmetics', daysInTransit: 2, promisedDays: 6, lastScanHoursAgo: 5, congestion: 'low', documents: ['commercial_invoice', 'packing_list', 'ingredients_list'] } },
    'customs-hold': { label: 'Customs hold — CN→US electronics, missing battery declaration', parcel: { id: 'PM-DEMO-002', lane: 'CN->US', category: 'electronics', daysInTransit: 8, promisedDays: 10, lastScanHoursAgo: 96, congestion: 'high', customsHold: true, documents: ['commercial_invoice', 'packing_list'] } },
    'lost-scan': { label: 'Scan gap + address issue — CN→EU general', parcel: { id: 'PM-DEMO-003', lane: 'CN->EU', category: 'general', daysInTransit: 13, promisedDays: 12, lastScanHoursAgo: 80, congestion: 'medium', addressIssue: true, weightMismatchKg: 0.9, documents: ['commercial_invoice', 'packing_list'] } }
  };

  return { LIMITS, LANES, REQUIRED_DOCS, SCENARIOS, validateParcel, validateNetwork, validateManifest,
    etaEstimator, anomalyDetector, customsDocChecker, reroutePlanner, runScenario, loadPeerNetwork, explainWithLLM };
});
