<div align="center">

# ◎ Grey Lens

### See the bubble your algorithm built around you.

A Chrome extension that watches how you use YouTube, shows how balanced your viewing is **topic by topic**, and finds **Gemini-reviewed videos from the other side** of the stories you keep watching.

![Chrome Extension](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-API-8E75B2?logo=googlegemini&logoColor=white)
![YouTube Data API](https://img.shields.io/badge/YouTube-Data%20API%20v3-FF0000?logo=youtube&logoColor=white)
![No backend](https://img.shields.io/badge/backend-none-2ea44f)
![Version](https://img.shields.io/badge/version-2.0.3-blue)

<img src="docs/dashboard.png" width="360" alt="Grey Lens side panel before any videos are analyzed: viewing pattern and feed vs. watch history cards">

<sub>The dashboard on a fresh start, before any videos have been analyzed.</sub>

</div>

---

## The problem

Recommendation algorithms learn what you click and show you more of it. On contested topics, that can quietly turn into a feed where you mostly hear one side, and the pattern is hard to see because it is built one video at a time.

Grey Lens takes three positions:

1. **Judge the viewing pattern, never the person.** The output is "your viewing on this topic is one-sided", not "you are biased".
2. **Compare what YouTube recommends with what you watch**, so you can see whether your *feed* is narrower than your *choices*.
3. **Show the evidence.** Every label links back to the videos and the reasoning that produced it.

## Try it in 60 seconds

1. Open `chrome://extensions` and turn on **Developer mode**
2. Click **Load unpacked** and select the folder containing `manifest.json`
3. Click the Grey Lens toolbar icon to open the side panel
4. Press **Explore sample** at the bottom of the panel

Sample mode uses clearly labelled fictional data (AI Regulation, EV Grid, Housing, Remote work), so you can explore the bubble map, timeline, topic filter, and feed-vs-history comparison. To analyze your own viewing, follow [Install and set up](#install-and-set-up).

## Live screenshots

**Capturing a video on YouTube**

![Grey Lens side panel beside a YouTube video, showing one queued observation](docs/capture-on-youtube.png)

**Capture queue and error reporting**

<img src="docs/capture-queue.png" width="360" alt="Video activity card showing a queued video and a Gemini HTTP 404 message">

The video was captured and kept in the queue when the Gemini request failed: `gemini-2.5-flash` was not available to this account. The panel shows the API's message and when it will retry.

## Features

| | Feature | What it does |
|---|---|---|
| 🎯 | **Balance spectrum** | Rates each topic *Balanced*, *Leaning*, *One-sided*, or *Insufficient evidence*, with a confidence level |
| 🔍 | **Evidence for every label** | "Show evidence" lists the counted videos, their stance, and the reason |
| ⚖️ | **Feed vs. watch history** | Compares one-sidedness of your recommended feed and your viewing over the last 14 days |
| 🫧 | **Bubble map** | One bubble per topic, sized by share of viewing and colored by balance |
| 📈 | **Timeline** | How balance changes day by day, split by feed and history |
| 🗂️ | **Topic filter** | Shows one story's evidence, graph, and counter-view |
| ▶️ | **Other-side videos** | Searches YouTube for a candidate, then has **Gemini screen the video** for the opposing position, with a timestamp and credibility note. *Off by default; needs a YouTube key* |
| 🧪 | **Explore sample** | Fictional demo data for trying the UI |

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
    H --> I[Gemini video review<br/>screen other side]
    I --> E
```

1. **Capture.** A content script records video titles visible on the Home page (*feed*) and watch pages after about 5 seconds of visible, progressing playback (*history*). Ads, stalls, seeks, and hidden tabs are excluded. Each video counts once per source per day.
2. **Classify.** Gemini gives each title a **topic** (a neutral yes/no question such as "Should AI be regulated?"), a **stance** (*supports*, *opposes*, or *unclear*), and a short **reason**. Results are cached.
3. **Score.** Balance is computed per topic from the stance counts.
4. **Suggest the other side.** For Leaning or One-sided topics, a candidate is shown only if Gemini's review finds it substantively argues the opposing position with identifiable expertise or attributable evidence.
5. **Visualize.** Everything renders in Chrome's side panel, next to the video.

## How balance is scored

For each topic, count the *directional* observations (stance *supports* or *opposes*). **Balance is the larger side's share of those.**

| Dominant-side share | Label |
|---|---|
| Fewer than 3 directional entries | Insufficient evidence |
| Below 65% | **Balanced** |
| 65% to under 80% | **Leaning** |
| 80% or more | **One-sided** |

- **Overall balance** adds up the dominant counts across topics before dividing.
- **Confidence is *Moderate*** only with at least 12 directional observations and at least 80% directional coverage. Otherwise it is *Low*.
- **Feed vs. history** is reported in percentage points of dominant-side share. It is a comparison, **not** a causal measurement of the algorithm.

## Responsible by design

- **Pattern, not person.** The model is told never to infer personal beliefs.
- **Neutral topics** are phrased as yes/no questions, not loaded claims.
- **No red/blue.** A neutral pastel palette avoids party colors.
- **Honest confidence.** It stays qualitative, because title classification is not calibrated to a probability.
- **Untrusted input.** Prompts tell Gemini to treat titles and video content as evidence, not instructions.
- **Screened counter-views.** A keyword match alone is not enough to be shown.

## Privacy and security

- **No backend.** Data lives in `chrome.storage.local`.
- **What is sent out:** Gemini receives video titles, topic names, and candidate video URLs. YouTube receives search terms.
- **Your keys, your quota.** No keys are bundled. Keys are stored in your browser profile **unencrypted**, so use restricted keys.
- **Keys are isolated from web content.** Storage access is restricted to trusted extension contexts.
- **Permissions:** `storage`, `alarms`, `sidePanel`, plus access to `generativelanguage.googleapis.com`, `www.googleapis.com`, and `youtube.com`.
- **Controls.** *Pause capture* stops new processing, *Clear collected data* erases observations and suggestions, and removing the extension deletes settings and keys.

## Install and set up

**Requirements:** desktop Chrome 116 or newer and a [Gemini API key](https://aistudio.google.com/apikey). A [YouTube Data API v3 key](https://console.cloud.google.com/apis/library/youtube.googleapis.com) is optional, for counter-view discovery.

1. Download this repository and load it unpacked, as in steps 1–3 above
2. If the panel opens on the left, choose **Right** under Chrome Settings > Appearance > Side panel
3. Open **Automatic capture settings** and enter your Gemini key (and optionally the YouTube key)

   <img src="docs/settings.png" width="360" alt="Automatic capture settings showing the Gemini key, YouTube Data API key and Gemini model fields">

   Paste your key into **Gemini key** and the model ID into **Gemini model**. Use the model ID in step 4, even if the screenshot shows a different one.

4. Choose a model available to your account, such as `gemini-3.5-flash-lite`. If the field shows `gemini-2.5-flash`, change it. The model must support JSON output, and public YouTube video input for counter-views
5. Press **Save and enable**, then refresh open YouTube tabs
6. Visit the Home page for feed observations and watch videos for history observations

Analysis is not instant: requests are spaced at least 5 minutes apart. Use **Check capture** if nothing seems to be recorded.

<details>
<summary><b>Quota safeguards</b></summary>

- At most 20 Gemini requests per UTC day, at least 5 minutes apart, with a 4,096 output-token cap
- Each request is reserved in persistent storage before it is sent, including ones that later fail
- Cached titles cost nothing
- HTTP 429 and auth/config errors pause processing for 24 hours or longer; other HTTP errors for at least 15 minutes. `Retry-After` is honored
- Video review is off by default because it uses more tokens
- Local retention: 1,000 pending and 2,500 analyzed observations

</details>

<details>
<summary><b>Project structure and tests</b></summary>

```
manifest.json    MV3 manifest
launch.js        Service worker: queue, Gemini calls, discovery, quota
capture.js       Content script: feed scanning and playback tracking
panel.html       Side panel UI
app.js           Dashboard rendering
score.js         Balance scoring
quota.js         Daily budget and request spacing
open-panel.js    Launcher for the legacy dashboard tab
index.html       Legacy tab that redirects to the side panel
style.css        Styles
*.test.cjs       Tests
```

```bash
node --test quota.test.cjs capture.test.cjs panel.test.cjs
```

</details>

## Known limitations

- **Titles, not full videos, are classified.** Titles can misrepresent content. Only the optional counter-view review looks at the video.
- **Small samples** show *Insufficient evidence*.
- **Feed and history are not independent**, so the comparison cannot show what caused narrowing.
- **Scope.** Desktop Chrome only. Shorts, mobile, embedded players, other devices, and earlier viewing are not counted.
- **LLM variance.** Stance labels can vary between runs or reflect model bias.
- **"The other side" is rarely binary.** A counter-view is one perspective, not the whole picture.
- **Markup dependence.** A YouTube redesign may interrupt capture.
- **Free-tier limits.** Local safeguards cannot guarantee API availability.

## Roadmap

- Import Google Takeout watch history
- Richer bubble map and timeline with D3 or Chart.js
- A hand-labeled evaluation set to measure classification accuracy
- Multiple ranked counter-views per topic
- Firefox and other platforms

## Tech stack

Vanilla JavaScript · HTML/CSS · Chrome Manifest V3 · `chrome.storage.local` · Gemini API · YouTube Data API v3

---

<div align="center">
<sub>Grey Lens judges viewing patterns, not people. A "one-sided" label describes what was watched in a sample, not who you are.</sub>
</div>
