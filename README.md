<div align="center">

# ◎ Grey Lens

### See the bubble your algorithm built around you.

A Chrome extension that watches how you use YouTube, shows how balanced your viewing is **topic by topic**, and finds **Gemini-reviewed videos from the other side** of the stories you keep watching.

![Chrome Extension](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-API-8E75B2?logo=googlegemini&logoColor=white)
![YouTube Data API](https://img.shields.io/badge/YouTube-Data%20API%20v3-FF0000?logo=youtube&logoColor=white)
![No backend](https://img.shields.io/badge/backend-none-2ea44f)
![Tests](https://img.shields.io/badge/tests-6%20passing-2ea44f)
![Version](https://img.shields.io/badge/version-2.0.3-blue)

<!-- TODO: add a hero screenshot or a 20-second GIF of the side panel here -->
<!-- ![Grey Lens side panel](docs/hero.png) -->

</div>

---

## The problem

Recommendation algorithms learn what you click and show you more of it. On contested topics, that can quietly turn into a feed where you only ever hear one side, and you never see the pattern because it is built one video at a time.

Existing tools either lecture you ("you are biased") or stop at a chart. Grey Lens does three things differently:

1. **It judges the viewing pattern, never the person.** The output is "your viewing on this topic is one-sided", not "you are biased".
2. **It compares what YouTube recommends with what you actually watch**, so you can see whether your *feed* is narrower than your *choices*.
3. **It shows its evidence.** Every label links back to the videos and the reasoning that produced it.

## Try it in 60 seconds

1. Open `chrome://extensions` and turn on **Developer mode**
2. Click **Load unpacked** and select this folder (the one containing `manifest.json`)
3. Click the Grey Lens toolbar icon to open the side panel
4. Get a free Gemini API key from AI Studio.
5. Scroll down on the side panel insert the API.
6. Select the working Gemini Model.
7. Press **Explore sample** at the bottom of the panel

Sample mode uses clearly labelled fictional data (AI Regulation, EV Grid, Housing, Remote work) so you can explore the bubble map, timeline, topic filter, and feed-vs-history comparison immediately. Live metrics are never hard-coded.

## Features

| | Feature | What it does |
|---|---|---|
| 🎯 | **Balance spectrum** | Each topic is rated *Balanced*, *Leaning*, or *One-sided* (or *Insufficient evidence*), with a confidence level |
| 🔍 | **Evidence for every label** | Expand "Show evidence" to see which videos were counted, their stance, and the reason |
| ⚖️ | **Feed vs. watch history** | Compares the one-sidedness of your recommended feed against your own viewing over the last 14 days |
| 🫧 | **Bubble map** | One bubble per topic, sized by share of your viewing and colored by balance. Tap to drill in |
| 📈 | **Timeline** | How balance changes day by day, split by feed and history |
| 🗂️ | **Topic filter** | Pick one story and see only its evidence, graph, and counter-view |
| ▶️ | **Other-side videos** | Finds a candidate with the YouTube Data API, then has **Gemini watch the video** to confirm it really argues the opposing position, with a timestamp and a credibility note |
| 🧪 | **Explore sample** | Fictional demo data so anyone can try the UI without keys |

## How it works

```mermaid
flowchart LR
    A[YouTube Home feed<br/>visible titles] --> C
    B[Watch page<br/>5s of real playback] --> C
    C[Content script<br/>capture.js] -->|observations| D[Service worker<br/>launch.js]
    D --> E[(chrome.storage.local<br/>queue, rows, cache)]
    D -->|batches of up to 20 titles| F[Gemini<br/>topic + stance]
    F --> E
    E --> G[Side panel<br/>panel.html + app.js]
    D -->|topic is Leaning / One-sided| H[YouTube Data API<br/>find candidate]
    H --> I[Gemini video review<br/>verify other side]
    I --> E
    G --> J[Balance spectrum<br/>Bubble map · Timeline<br/>Topic filter · Counter-views]
```

**1. Capture.** A content script on `youtube.com` records two kinds of observation:
- **Feed:** video titles visible on the Home page
- **History:** a regular watch page counts only after about **5 seconds of visible, progressing playback** (ads, stalls, seeks, and hidden tabs are excluded)

Each video counts once per source per calendar day.

**2. Classify.** The background service worker sends batches of up to 20 unique titles to Gemini. Each title gets a **topic** (a neutral yes/no question such as "Should AI be regulated?"), a **stance** (*supports*, *opposes*, or *unclear*), and a short **reason**. Unrelated entertainment is marked unclear. Results are cached by model, video ID, and title.

**3. Score.** Balance is computed per topic from the stance counts (see [How balance is scored](#how-balance-is-scored)).

**4. Suggest the other side.** For topics that are Leaning or One-sided, Grey Lens searches the YouTube Data API for the opposing position, then asks Gemini to **analyze the candidate video from its URL**. A video is shown only if Gemini confirms it substantively argues the opposite side with identifiable expertise or attributable evidence. Unverified or uncertain videos are rejected.

**5. Visualize.** Everything renders in Chrome's native **side panel**, next to the video you are watching.

## How balance is scored

For each topic, count the *directional* observations (those with stance *supports* or *opposes*). **Balance is the larger side's share of those.**

| Dominant-side share | Label |
|---|---|
| Fewer than 3 directional entries | Insufficient evidence |
| Below 65% | **Balanced** |
| 65% to under 80% | **Leaning** |
| 80% or more | **One-sided** |

- **Overall balance** adds up the dominant counts across topics before dividing.
- **Confidence is *Moderate*** only with at least 12 directional observations and at least 80% directional coverage. Everything else is *Low*.
- **Feed vs. history** is reported in percentage points of dominant-side share. It is a comparison, **not** a causal measurement of the algorithm.

## Responsible by design

Grey Lens is a mirror, not a judge, and several choices reflect that:

- **Pattern, not person.** The wording is always about the viewing pattern on a topic. The model is told never to infer personal beliefs.
- **Neutral topics.** Topics are phrased as neutral yes/no questions, not as loaded claims.
- **No red/blue.** Stance colors are a neutral pastel palette so the tool does not read as party politics.
- **Honest confidence.** Confidence stays qualitative, because title classification is not calibrated to a probability.
- **Titles are treated as untrusted input.** Prompts instruct Gemini to handle titles and video content as evidence, not instructions.
- **Counter-views are verified, not just searched.** A keyword match is not enough to be shown.
- **Limits are stated, not hidden.** See [Known limitations](#known-limitations).

## Privacy and security

- **No backend.** Everything runs in your browser. Data lives in `chrome.storage.local`.
- **What leaves your browser:** Gemini receives video titles, topic names, and candidate video URLs. YouTube receives search terms. Nothing else is sent anywhere.
- **Your keys, your quota.** You supply your own Gemini key and optional YouTube Data API key. No keys are bundled in this repo.
- **Keys are isolated from web content.** Storage access is restricted to trusted extension contexts, so the YouTube page script cannot read them. Keys are stored in your browser profile **unencrypted**, so use restricted keys.
- **Minimal permissions:** `storage`, `alarms`, `sidePanel`, plus access to `generativelanguage.googleapis.com`, `www.googleapis.com`, and `youtube.com`.
- **You are in control.** *Pause capture* stops new processing. *Clear collected data* erases observations and suggestions. Removing the extension deletes settings and keys.
- **Local retention caps:** 1,000 pending and 2,500 analyzed observations.

## Quota-safe by design

Grey Lens is built to run on free-tier keys without surprises:

- At most **20 Gemini requests per UTC day**, spaced **at least 5 minutes** apart, with a **4,096 output-token cap**
- Every request is **reserved in persistent storage before it is sent**, including requests that later fail, so restarts and retries cannot exceed the budget
- Titles are **cached**, so repeat videos cost nothing
- HTTP 429 and auth/config errors pause processing for 24 hours or longer. Other HTTP errors pause for at least 15 minutes. `Retry-After` headers are honored
- **Video review is off by default** because it uses more tokens. Enable it in settings when you want counter-view suggestions

## Install and set up

**Requirements:** desktop Chrome 116 or newer, and a [Gemini API key](https://aistudio.google.com/apikey). A [YouTube Data API v3 key](https://console.cloud.google.com/apis/library/youtube.googleapis.com) is optional and only needed for counter-view discovery.

1. Clone or download this repository
   ```bash
   git clone https://github.com/<your-username>/grey-lens.git
   ```
2. Open `chrome://extensions` and enable **Developer mode**
3. Click **Load unpacked** and select the folder containing `manifest.json`
4. Click the Grey Lens icon to open the side panel (if it opens on the left, choose **Right** under Chrome Settings > Appearance > Side panel)
5. Open **Automatic capture settings**, enter your Gemini key (and optionally the YouTube key), choose a Gemini model (default `gemini-2.5-flash`, which must support JSON output and public YouTube video input), then press **Save and enable**
6. Refresh any YouTube tabs that were already open
7. Browse YouTube normally. Visit the Home page for feed observations, and watch videos for history observations

Use **Check capture** in the panel if nothing seems to be recorded. It tests the connection to the active tab and tells you what is missing.

## Project structure

```
grey-lens/
├── manifest.json        # MV3 manifest: permissions, side panel, content script
├── launch.js            # Background service worker: queue, Gemini calls, discovery, quota
├── capture.js           # Content script: feed scanning and playback tracking
├── panel.html           # Side panel UI
├── app.js               # Dashboard rendering: spectrum, bubble map, timeline, filter
├── score.js             # Balance scoring (dominant-side share, labels, confidence)
├── quota.js             # Daily budget and request spacing
├── open-panel.js        # Launcher for the legacy dashboard tab
├── index.html           # Legacy tab that redirects users to the side panel
├── style.css            # Styles
├── 16.png 48.png 128.png
├── quota.test.cjs       # Tests: budget, spacing, cache, 429 backoff, queue states
├── capture.test.cjs     # Capture tests
└── panel.test.cjs       # Panel tests
```

## Tests

```bash
node --test quota.test.cjs
```

Covers reserve-before-call and request spacing, daily cap and UTC rollover, cache hits with zero API usage, `Retry-After` handling on HTTP 429, the queued to analyzing to analyzed flow, and cooldown behavior that preserves the queue.

## Known limitations

We would rather state these than have you discover them:

- **Titles, not full videos, are classified.** Titles can misrepresent a video's content. Only the optional counter-view review analyzes actual video content.
- **Small samples.** Labels need enough directional observations. With little data the tool says *Insufficient evidence* instead of guessing.
- **The feed and history are not independent.** Recommendations are partly built from your history, so the comparison shows *whether your feed is narrower than your choices*, not *who caused the narrowing*.
- **Scope.** Desktop Chrome only. Shorts, mobile, embedded players, other devices, and viewing from before installation are not counted. For clean graphs, start from a fresh install.
- **LLM variance.** Stance labels come from a language model and can vary between runs or reflect model bias. Treat them as an estimate, not a verdict.
- **"The other side" is rarely binary.** Counter-views are one credible perspective, not the whole picture.
- **Markup dependence.** Capture relies on YouTube's page structure, so a YouTube redesign may interrupt collection.
- **Free-tier limits.** Local safeguards cannot guarantee availability. Model and project limits, input tokens (especially video), and other clients still apply.

## Roadmap

- Import Google Takeout watch history for far larger samples and true timelines
- Real charting library (D3 or Chart.js) for richer bubble map and timeline interactions
- A hand-labeled evaluation set and repeated-run agreement to turn qualitative confidence into a measured number
- Multiple counter-views per topic, ranked by credibility
- Firefox support and other platforms beyond YouTube

## Tech stack

JavaScript (vanilla) · HTML/CSS · Chrome Extensions Manifest V3 (service worker, side panel, alarms, content scripts) · `chrome.storage.local` · Gemini API (text classification and video understanding) · YouTube Data API v3

## Team

<!-- Replace with your team details -->
Built for **<Hackathon Name>** by **<Your Name / Team Name>**.

## License

<!-- Add a LICENSE file, then keep this line -->
Released under the [MIT License](LICENSE).

---

<div align="center">
<sub>Grey Lens judges viewing patterns, not people. A "one-sided" label describes what was watched in a sample, not who you are.</sub>
</div>
