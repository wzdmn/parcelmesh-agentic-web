# 📦 ParcelMesh — an open agentic website for cross-border parcel exceptions

Built for the **Open Agentic Web Challenge** (Cognizant), following the
[Minimum Viable Specification for a Worldwide Agentic Web, MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).

ParcelMesh is a small network of browser agents that handle the moment a
cross-border parcel goes wrong. A coordinator delegates to four specialists:

| Agent | Job |
|---|---|
| `parcel_coordinator` (front agent) | Accepts a parcel scenario, delegates, returns verdict + trace |
| `eta_estimator` | Total/remaining transit days from a synthetic lane baseline + congestion/hold/weather factors |
| `anomaly_detector` | Exception risk score (0–100) from scan gaps, customs holds, address issues, missed promises |
| `customs_doc_checker` | Required vs. present documents per category (general / electronics / cosmetics / food) |
| `reroute_planner` | Recovery options (expedite, alternate gateway, address fix, monitor) — proposals only, user confirms |

**All parcel data is labelled synthetic demo data** — this is not a carrier
tracking service. The deterministic core runs **offline in the browser with no
API key**; an optional bring-your-own-key (BYOK) panel lets a visitor narrate
results with any OpenAI-compatible router (default: hosted Otari,
`alibaba/qwen3.8-flash`). The visitor's key stays in their browser and is sent
only to the router they chose.

## Spec conformance (MVP Profile 0.3)

- **Published artifacts (§3.3):** `agent-manifest.json` (networks with
  `name`/`front_man`/`hocon`, `llm_router`, `allowed_peers`/`peer_policy`),
  `parcelmesh.network.json` (resolved, data-only network definition — JSON
  serialization of the Neuro SAN HOCON model, §2), `links.json` (peer-link
  map), plus optional `.well-known/nsdeploy/agent.json` discovery metadata.
- **Agent definitions (§2.1):** every agent has `name`,
  `function.description`, `function.parameters` (JSON Schema), `instructions`,
  and `tools[]`; all internal references resolve; instructions are public by
  design and contain no secrets.
- **Browser execution (§3.1):** `runtime.js` parses/validates the network
  (rejecting duplicates, dangling references, invalid input — fail closed),
  runs the front agent and its delegations with a step budget, and exposes an
  observable inter-agent trace without secrets.
- **Peer loading (§3.2):** exact network-name match against the peer's
  `agent-manifest.json`, consent before contacting a third-party origin,
  `allowed_peers` enforcement (closed by default), no private context
  (`sly_data`) sent by default, credentials never sent to peers.
- **Pluggable inference (§4):** site-published default router metadata +
  optional BYOK; a missing key stops the model call with a clear setup error;
  the key is never placed in URLs, manifests, traces or peer requests.
- **Agent-to-agent invocation:** other sites can load the network definition
  via the manifest, invoke via URL parameters
  (`?scenario=customs-hold&autorun=1`), or embed the page and use
  `postMessage({type:"parcelmesh:invoke", parcel})` → `parcelmesh:result`.
- **Hosting:** any static HTTPS host; serve the public agent files with
  `Access-Control-Allow-Origin: *` (GitHub Pages does this) so other agent
  sites' browsers can fetch them.

Honest scope note: ParcelMesh implements the MVP publication, browser-runtime,
BYOK and peer-loading behaviours above with a deterministic core. It does not
bundle the reference nsDeploy runtime, a public MCP facade (needs an app
host — declared `available:false` in the manifest), or live carrier data.

## Run it

```bash
python3 -m http.server 8080   # then open http://127.0.0.1:8080/
node tests/run-tests.js       # Node test suite (manifest/network/agents/peer/BYOK)
```

Try the three demo scenarios (on-track, customs-hold, lost-scan), edit the
parcel JSON, watch the inter-agent trace, and check the conformance panel.

## Why this problem

The author is an air-traffic-control undergraduate pivoting into supply
chain. Air traffic control and parcel exception handling are the same shape of
problem — many moving objects, a promised time, exceptions that need a
coordinated response — and the open agentic web is a natural way to publish
that coordination logic so any other agent (a shop, a freight forwarder, a
buyer's assistant) can call it.

MIT licensed.
