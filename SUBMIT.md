# Devpost submission pack — Open Agentic Web Challenge (Cognizant)

- Challenge: https://cognizant-agenticweb.devpost.com/ (rules: /rules)
- **Deadline: Jan 11, 2027 8:00 AM PT = Jan 12, 2027 00:00 Beijing time**
- Prizes: $5,000 / $3,000 / $2,000 cash + Otari credits. Free entry, solo OK.
- **The live site must stay up through judging (~Jan 19, 2027).** Do not delete the repo/site before then.
- Video: **< 2 minutes, public YouTube, you personally explain on camera/voice — AI narration is NOT allowed.** Script below (~100 seconds spoken).

## Hosting steps (GitHub Pages, ~3 minutes, do this first)

1. Open https://github.com/wzdmn/parcelmesh-agentic-web → **Settings → Pages**.
2. Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → **Save**.
3. Wait ~1 minute; site URL will be **https://wzdmn.github.io/parcelmesh-agentic-web/**
4. Verify: open the site, run the "customs-hold" scenario, and open
   `https://wzdmn.github.io/parcelmesh-agentic-web/agent-manifest.json` directly.
   GitHub Pages serves these public files with CORS `*`, as the spec requires.
5. Use that URL as the Devpost "site URL". (If Pages is unavailable, any static
   HTTPS host works; keep `agent-manifest.json`, `parcelmesh.network.json`,
   `links.json` at the site root with `Access-Control-Allow-Origin: *`.)

## Devpost fields (copy-paste)

**Project title:** ParcelMesh — Open Agentic Parcel Exceptions

**Tagline:** A browser agent network that diagnoses cross-border parcel exceptions — ETA, anomaly risk, customs documents, reroute options — published as open JSON any agent site can call.

**Site URL:** https://wzdmn.github.io/parcelmesh-agentic-web/

**Code repository:** https://github.com/wzdmn/parcelmesh-agentic-web

**Built with:** HTML, CSS, JavaScript (vanilla, no build step), JSON, GitHub Pages, Otari (optional BYOK), OpenAI-compatible LLM APIs, Node.js (tests)

**Description:**

### Inspiration
I'm an air-traffic-control undergraduate pivoting into supply chain. The two fields share a shape: many moving objects, a promised time, and exceptions that need a coordinated response. Cross-border parcels fail in predictable ways — customs holds, scan gaps, missing documents, congested hubs — and today every shop, forwarder and buyer re-implements that diagnosis privately. The Open Agentic Web lets me publish it once, as an agent network any other website's agents can load and call.

### What it does
ParcelMesh is an open agentic website (Worldwide Agentic Web MVP Profile 0.3) for cross-border parcel exception handling. A front agent, `parcel_coordinator`, delegates to four specialists: `eta_estimator` (transit-time estimate from lane baselines plus congestion/hold/weather factors), `anomaly_detector` (0–100 exception risk from scan gaps, holds, address issues), `customs_doc_checker` (required vs. present documents per category), and `reroute_planner` (expedite / alternate gateway / address-fix / monitor options, proposed only — the user confirms any write). Visitors pick a labelled synthetic scenario or edit the parcel JSON, and see the verdict, KPIs, and a full inter-agent trace. Other agent sites can invoke ParcelMesh three ways: load its published network definition via `agent-manifest.json`, call it with URL parameters (`?scenario=customs-hold&autorun=1`), or embed it and use `postMessage`.

### How I built it
Plain HTML/CSS/JavaScript, no build step, hosted as static files. `agent-manifest.json` indexes the network (`name`/`front_man`/`hocon`, LLM router metadata, peer policy); `parcelmesh.network.json` is the resolved, data-only network definition (JSON serialization of the Neuro SAN HOCON model) with each agent's description, JSON-Schema parameters, instructions and tools; `links.json` is the peer-link map; `runtime.js` validates and executes the network in the browser with a step budget and fail-closed errors. The core is deterministic and runs offline with no API key; an optional BYOK panel lets visitors narrate results with their own key on any OpenAI-compatible router (default hosted Otari, `alibaba/qwen3.8-flash`) — the key stays in their browser and is never sent to peer sites. Peer loading enforces `allowed_peers`, asks consent before contacting a third-party origin, requires an exact network-name match, and sends no private context by default. A Node test suite covers the manifest/network schema, every agent, scenario outputs, peer refusal/loading, and BYOK key handling.

### Challenges
Making the site genuinely conformant rather than demo-shaped: exact-name peer resolution, deny-by-default private context, consent before contact, and honest failure modes (invalid parcels and missing keys fail closed with clear errors). I also chose a deterministic core so judges can verify behaviour without spending model credits, with the LLM as optional narration only.

### Accomplishments
A complete, self-checking agentic website: the page fetches its own published manifest and network definition and reports conformance live. Three demo scenarios exercise on-track, customs-hold and scan-gap paths end to end, and the same runtime code is unit-tested in Node.

### What I learned
How the MVP 0.3 profile composes: manifest → resolved network definition → browser runtime → consent-gated peer loading, and why publishing agent instructions as public data (with secrets kept out) is the interoperability unlock.

### What's next
Real carrier/lane data behind a site action, a public MCP facade on an app host, and listing in agent registries so shops' and forwarders' agents can discover ParcelMesh.

**Note on data:** all parcel data is labelled synthetic demo data; ParcelMesh is not a carrier tracking service.

## Screenshot shot list (take after Pages is live, 1280×800 or similar)

1. Hero + scenario picker with "customs-hold" selected, verdict visible after Run (exception verdict, KPIs).
2. Inter-agent trace + raw JSON expanded.
3. Conformance self-check panel all ✅, with `agent-manifest.json` open in a second tab/window if possible.
4. BYOK settings panel (no real key visible — leave the key field empty).
5. (Optional) On-track scenario showing green verdict.

## Video script (<2 min, you narrate personally — no AI voice)

Record screen + your voice (face optional but personal explanation required). ~100s at normal pace.

- **[0:00–0:15, show site]** "Hi, I'm [your name], an air-traffic-control student moving into supply chain. This is ParcelMesh, my open agentic website for cross-border parcel exceptions."
- **[0:15–0:40, run customs-hold scenario]** "I pick a synthetic scenario: an electronics parcel stuck in US customs. The coordinator agent delegates to four specialists — ETA, anomaly detection, customs documents, reroute planning. Verdict: exception, act now. ETA is 16.5 days, six and a half days late; risk is high because there's been no scan for 96 hours; and the battery declaration is missing."
- **[0:40–1:00, scroll trace + options]** "Here's the inter-agent trace — every call and result is observable. The reroute planner proposes expediting at the next hub, but write actions need my confirmation; the agent can't just do it."
- **[1:00–1:25, show manifest/network JSON + conformance panel]** "This follows the MVP 0.3 spec: `agent-manifest.json` indexes the network, `parcelmesh.network.json` is the public data-only agent definition, and the runtime executes it entirely in the browser. The page even self-checks its own conformance. Other agent sites can load this network, or invoke it by URL or postMessage."
- **[1:25–1:45, show BYOK panel]** "No key is needed for the core. Optionally, visitors bring their own key — default Otari — and it never leaves their browser or goes to peer sites. Peer loading is consent-gated and fail-closed."
- **[1:45–1:55, back to hero]** "All data is labelled synthetic. ParcelMesh: publish the coordination logic once, let any agent call it. Thanks for watching."

Upload as **public** YouTube video, paste the link into Devpost.

## Final checklist

- [ ] GitHub Pages enabled, site + `agent-manifest.json` load over HTTPS
- [ ] Registered on Devpost for the challenge (your own account)
- [ ] Title / tagline / description / built-with / site URL / repo URL pasted
- [ ] 3–5 screenshots uploaded
- [ ] <2 min public YouTube video (your own voice) linked
- [ ] Submitted before **Jan 12, 2027 00:00 Beijing**; site kept live until ~Jan 19, 2027
