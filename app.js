/* =====================================================================
   PulseLPU — Groq LLM Playground, Battle Arena & Whisper Lab
   Author: Arman (@gvtd6485)
   ===================================================================== */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const MODELS = [
  { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B Versatile", ctx: "128k", tps: 295, inCost: 0.59, outCost: 0.79, reasoning: false },
  { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B Instant", ctx: "128k", tps: 760, inCost: 0.05, outCost: 0.08, reasoning: false },
  { id: "deepseek-r1-distill-llama-70b", name: "DeepSeek R1 Distill 70B", ctx: "128k", tps: 270, inCost: 0.75, outCost: 0.99, reasoning: true },
  { id: "qwen-qwq-32b", name: "Qwen QwQ 32B (Reasoning)", ctx: "128k", tps: 420, inCost: 0.29, outCost: 0.39, reasoning: true },
  { id: "gemma2-9b-it", name: "Gemma 2 9B IT", ctx: "8k", tps: 560, inCost: 0.20, outCost: 0.20, reasoning: false },
  { id: "mixtral-8x7b-32768", name: "Mixtral 8x7B 32k", ctx: "32k", tps: 510, inCost: 0.24, outCost: 0.24, reasoning: false },
];

const state = {
  apiKey: localStorage.getItem("pulselpu_groq_key") || "",
  theme: localStorage.getItem("pulselpu_theme") || "violet",
  messages: [],
  busy: false,
  recorder: null,
  recStream: null,
  recChunks: [],
  micRaf: null,
};

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* ---------------------------------------------------------------------
   THEME SWITCHER
   --------------------------------------------------------------------- */
function initTheme() {
  const selector = $("#theme-selector");
  if (selector) {
    selector.value = state.theme;
    document.documentElement.setAttribute("data-theme", state.theme);
    selector.addEventListener("change", (e) => {
      const val = e.target.value;
      state.theme = val;
      document.documentElement.setAttribute("data-theme", val);
      localStorage.setItem("pulselpu_theme", val);
    });
  }
}

/* ---------------------------------------------------------------------
   TABS & API KEY MODAL
   --------------------------------------------------------------------- */
function initTabs() {
  $$(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".tab").forEach((b) => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
      $$(".workspace").forEach((w) => w.classList.remove("active"));
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      $("#tab-" + btn.dataset.tab).classList.add("active");
    });
  });
}

function syncModeBadge() {
  const live = Boolean(state.apiKey);
  $("#mode-led").classList.toggle("live", live);
  $("#mode-label").textContent = live ? "Groq Live API" : "Demo Mode";
}

function initModal() {
  const modal = $("#api-modal");
  $("#btn-api-modal").addEventListener("click", () => {
    $("#api-key-input").value = state.apiKey;
    modal.hidden = false;
  });
  $("#btn-close-modal").addEventListener("click", () => (modal.hidden = true));
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });
  $("#btn-save-key").addEventListener("click", () => {
    state.apiKey = $("#api-key-input").value.trim();
    if (state.apiKey) localStorage.setItem("pulselpu_groq_key", state.apiKey);
    else localStorage.removeItem("pulselpu_groq_key");
    syncModeBadge();
    modal.hidden = true;
  });
  $("#btn-clear-key").addEventListener("click", () => {
    state.apiKey = "";
    localStorage.removeItem("pulselpu_groq_key");
    $("#api-key-input").value = "";
    syncModeBadge();
    modal.hidden = true;
  });
}

/* ---------------------------------------------------------------------
   MODEL SELECTORS & HYPERPARAMETERS
   --------------------------------------------------------------------- */
function populateModels() {
  const opts = MODELS.map((m) => `<option value="${m.id}">${esc(m.name)} (${m.tps} T/s)</option>`).join("");
  $("#studio-model").innerHTML = opts;
  $("#arena-model-a").innerHTML = opts;
  $("#arena-model-b").innerHTML = opts;
  $("#arena-model-a").value = "llama-3.1-8b-instant";
  $("#arena-model-b").value = "llama-3.3-70b-versatile";
  updateModelMeta();
}

function updateModelMeta() {
  const m = MODELS.find((x) => x.id === $("#studio-model").value) || MODELS[0];
  $("#studio-model-meta").textContent = `Ctx: ${m.ctx} · ~$${m.inCost}/$${m.outCost} per 1M tok`;
}

function initParams() {
  $("#studio-model").addEventListener("change", updateModelMeta);
  const bind = (id, outId, fmt) => {
    const el = $("#" + id);
    el.addEventListener("input", () => ($("#" + outId).textContent = fmt(+el.value)));
  };
  bind("param-temp", "val-temp", (v) => v.toFixed(1));
  bind("param-max", "val-max", (v) => String(v));
  bind("param-topp", "val-topp", (v) => v.toFixed(2));
  $("#btn-reset-params").addEventListener("click", () => {
    $("#param-temp").value = 0.7; $("#val-temp").textContent = "0.7";
    $("#param-max").value = 1024; $("#val-max").textContent = "1024";
    $("#param-topp").value = 1; $("#val-topp").textContent = "1.00";
    $("#param-stop").value = "";
    $("#param-stream").checked = true;
    $("#param-json").checked = false;
  });
}

/* ---------------------------------------------------------------------
   TEXT FORMATTER (Markdown-lite + <think> inspector)
   --------------------------------------------------------------------- */
function formatOutput(raw) {
  let text = raw;
  let thinkHtml = "";
  const openIdx = text.indexOf("<think>");
  if (openIdx !== -1) {
    const closeIdx = text.indexOf("</think>");
    if (closeIdx !== -1) {
      const thought = text.slice(openIdx + 7, closeIdx).trim();
      text = (text.slice(0, openIdx) + text.slice(closeIdx + 8)).trim();
      thinkHtml = `<details class="think-box" open><summary>🧠 Chain-of-Thought Reasoning</summary><div class="think-content">${esc(thought)}</div></details>`;
    } else {
      const thought = text.slice(openIdx + 7).trim();
      text = text.slice(0, openIdx).trim();
      thinkHtml = `<details class="think-box" open><summary>🧠 Thinking on LPU...</summary><div class="think-content">${esc(thought)}</div></details>`;
    }
  }

  let html = esc(text)
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => `<pre><code>${code.trim()}</code></pre>`)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return thinkHtml + html;
}

/* ---------------------------------------------------------------------
   INFERENCE ENGINE (Groq Live SSE OR Built-in LPU Simulator)
   --------------------------------------------------------------------- */
function buildDemoReply(prompt, model, jsonMode) {
  const p = prompt.toLowerCase();
  let thought = "";
  if (model.reasoning) {
    thought = `<think>Analyzing prompt: "${prompt.slice(0, 80)}..."\n` +
      `1. Identify core intent and technical constraints.\n` +
      `2. Structure a concise, accurate response optimized for LPU streaming.\n` +
      `3. Verify formatting${jsonMode ? " (strict JSON requested)" : ""}.\n</think>\n\n`;
  }

  if (jsonMode || p.includes("json")) {
    return thought + "```json\n" + JSON.stringify({
      playground: "PulseLPU",
      author: "Arman",
      github: "gvtd6485-creator",
      model: model.id,
      models_hosted: [
        { id: "llama-3.3-70b-versatile", context_window: 131072, speed_tps: 295 },
        { id: "llama-3.1-8b-instant", context_window: 131072, speed_tps: 760 },
        { id: "deepseek-r1-distill-llama-70b", context_window: 131072, speed_tps: 270 }
      ]
    }, null, 2) + "\n```";
  }

  if (p.includes("lpu") || p.includes("groq") || p.includes("gpu")) {
    return thought + `**How Groq's LPU™ Achieves Ultra-Low Latency**\n\n` +
      `1. **Deterministic Execution:** Unlike traditional GPUs that rely on dynamic thread scheduling and multi-level caching, Groq's Language Processing Unit (LPU) uses a software-scheduled, deterministic tensor streaming architecture.\n` +
      `2. **On-Chip SRAM:** Model weights and KV-cache activations reside in high-bandwidth on-chip SRAM (~80 TB/s), avoiding external HBM bottlenecks during autoregressive token generation.\n` +
      `3. **High Throughput Streaming:** Generates tokens at sustained speeds of **${model.tps}+ T/s** with sub-150ms Time-to-First-Token (TTFT).`;
  }

  if (p.includes("binary search") || p.includes("python")) {
    return thought + `Here is an efficient **Binary Search** implementation in Python:\n\n` +
      "```python\ndef binary_search(arr: list[int], target: int) -> int:\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = lo + (hi - lo) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\n```\n" +
      `**Complexity:** Time Complexity is **O(log n)** because the search window is halved every step. Space Complexity is **O(1)**.`;
  }

  if (p.includes("widget") || p.includes("machine")) {
    return thought + `It still takes **3 minutes**.\n\n` +
      `Each machine independently crafts **1 widget in 3 minutes**. Running 100 machines concurrently outputs 100 widgets in the exact same 3-minute period.`;
  }

  if (p.includes("transformer") || p.includes("rnn") || p.includes("attention")) {
    return thought + `**Transformers (Self-Attention) vs. RNNs:**\n\n` +
      `• **Parallelism:** Transformers compute attention across all tokens concurrently; RNNs require sequential step-by-step state propagation.\n` +
      `• **Long-Range Context:** Multi-head attention connects arbitrary token pairs in O(1) distance, overcoming RNN vanishing gradient issues.\n` +
      `• **Memory Footprint:** Transformer attention scales quadratically O(n²) with context length, whereas RNNs maintain fixed hidden state size.\n` +
      `• **Hardware Efficiency:** LPUs execute Transformer matrix multiplications with ultra-high deterministic throughput.`;
  }

  return thought + `Processed on **${model.name}** (${model.ctx} context window).\n\n` +
    `Your prompt: *"${prompt}"*\n\n` +
    `In **Demo Mode**, PulseLPU simulates Groq LPU deterministic streaming at ~${model.tps} T/s. To execute live hardware inference, click **Demo Mode** in the header and paste your Groq API key (\`gsk_...\`).`;
}

async function runInference({ modelId, messages, temp, maxTokens, topP, stop, jsonMode, stream }, onChunk) {
  const model = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const t0 = performance.now();
  let ttft = null;
  let full = "";

  if (state.apiKey) {
    const body = {
      model: model.id,
      messages,
      temperature: temp,
      max_tokens: maxTokens,
      top_p: topP,
      stream,
    };
    if (stop) body.stop = stop;
    if (jsonMode) body.response_format = { type: "json_object" };

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${state.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Groq API ${res.status}: ${errText.slice(0, 180)}`);
    }

    if (!stream) {
      const data = await res.json();
      const elapsed = (performance.now() - t0) / 1000;
      full = data.choices?.[0]?.message?.content || "";
      const outTok = data.usage?.completion_tokens || Math.max(1, Math.round(full.length / 4));
      const inTok = data.usage?.prompt_tokens || 32;
      onChunk(full, { ttft: elapsed, elapsed, outTok, inTok, tps: outTok / Math.max(0.01, elapsed), model });
      return full;
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") break;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) {
            if (ttft === null) ttft = (performance.now() - t0) / 1000;
            full += delta;
            const elapsed = (performance.now() - t0) / 1000;
            const outTok = Math.max(1, Math.round(full.length / 4));
            const genTime = Math.max(0.01, elapsed - ttft);
            onChunk(full, { ttft, elapsed, outTok, inTok: 40, tps: outTok / genTime, model });
          }
        } catch (_) {}
      }
    }
    return full;
  }

  // Built-in LPU Simulator
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const target = buildDemoReply(lastUser, model, jsonMode);
  const chunks = target.match(/\S+\s*|\n/g) || [target];
  const ttftDelay = 70 + Math.random() * 55;
  await new Promise((r) => setTimeout(r, ttftDelay));
  ttft = (performance.now() - t0) / 1000;

  if (!stream) {
    full = target;
    const elapsed = (performance.now() - t0) / 1000;
    const outTok = Math.max(1, Math.round(full.length / 4));
    onChunk(full, { ttft, elapsed, outTok, inTok: 36, tps: model.tps, model });
    return full;
  }

  const msPerChunk = Math.max(4, Math.round(1000 / (model.tps / 1.4)));
  for (let i = 0; i < chunks.length; i++) {
    full += chunks[i];
    const elapsed = (performance.now() - t0) / 1000;
    const outTok = Math.max(1, Math.round(full.length / 4));
    const genTime = Math.max(0.01, elapsed - ttft);
    onChunk(full, { ttft, elapsed, outTok, inTok: 36, tps: Math.min(model.tps * 1.15, outTok / genTime), model });
    await new Promise((r) => setTimeout(r, msPerChunk));
  }
  return full;
}

function updateTelemetry({ ttft, elapsed, outTok, inTok, tps, model }) {
  $("#tel-tps").textContent = tps.toFixed(1);
  $("#tel-ttft").textContent = `${Math.round(ttft * 1000)} ms`;
  $("#tel-latency").textContent = `${elapsed.toFixed(2)} s`;
  $("#tel-tokens").textContent = `${inTok + outTok} (${inTok}→${outTok})`;
  const cost = (inTok * model.inCost + outTok * model.outCost) / 1e6;
  $("#tel-cost").textContent = `$${cost.toFixed(6)}`;
}

/* ---------------------------------------------------------------------
   STUDIO CHAT
   --------------------------------------------------------------------- */
function appendMessageCard(role, htmlContent, subtitle = "") {
  const card = document.createElement("div");
  card.className = `msg-card ${role === "user" ? "user-card" : "asst-card"}`;
  card.innerHTML = `
    <div class="msg-head">
      <span class="role-pill ${role === "user" ? "role-user" : "role-asst"}">${role === "user" ? "User" : "Assistant"}</span>
      <span class="muted small mono">${esc(subtitle)}</span>
    </div>
    <div class="msg-body">${htmlContent}</div>`;
  $("#chat-history").appendChild(card);
  const scroller = $("#studio-messages");
  scroller.scrollTop = scroller.scrollHeight;
  return card.querySelector(".msg-body");
}

async function handleStudioRun() {
  if (state.busy) return;
  const promptEl = $("#user-prompt");
  const text = promptEl.value.trim();
  if (!text) return;

  state.busy = true;
  $("#btn-run-studio").disabled = true;
  promptEl.value = "";

  appendMessageCard("user", esc(text));
  state.messages.push({ role: "user", content: text });

  const modelId = $("#studio-model").value;
  const model = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const bodyEl = appendMessageCard("assistant", `<span class="muted">Streaming on ${esc(model.name)}...</span>`, model.id);

  const reqMessages = [
    { role: "system", content: $("#system-prompt").value.trim() },
    ...state.messages,
  ];

  try {
    const reply = await runInference({
      modelId,
      messages: reqMessages,
      temp: +$("#param-temp").value,
      maxTokens: +$("#param-max").value,
      topP: +$("#param-topp").value,
      stop: $("#param-stop").value.trim(),
      jsonMode: $("#param-json").checked,
      stream: $("#param-stream").checked,
    }, (partial, stats) => {
      bodyEl.innerHTML = formatOutput(partial);
      updateTelemetry(stats);
      const scroller = $("#studio-messages");
      scroller.scrollTop = scroller.scrollHeight;
    });
    state.messages.push({ role: "assistant", content: reply });
  } catch (err) {
    bodyEl.innerHTML = `<span style="color:#fb7185">Error: ${esc(err.message)}</span>`;
  } finally {
    state.busy = false;
    $("#btn-run-studio").disabled = false;
  }
}

function initStudio() {
  $("#btn-run-studio").addEventListener("click", handleStudioRun);
  $("#user-prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleStudioRun(); }
  });
  $("#btn-clear-chat").addEventListener("click", () => {
    state.messages = [];
    $("#chat-history").innerHTML = "";
    $("#tel-tps").textContent = "0.0";
    $("#tel-ttft").textContent = "--";
    $("#tel-latency").textContent = "--";
    $("#tel-tokens").textContent = "--";
    $("#tel-cost").textContent = "$0.000000";
  });
  $$(".chip[data-prompt]").forEach((c) => {
    c.addEventListener("click", () => {
      $("#user-prompt").value = c.dataset.prompt;
      handleStudioRun();
    });
  });
}

/* ---------------------------------------------------------------------
   BATTLE ARENA
   --------------------------------------------------------------------- */
function initArena() {
  $("#btn-battle").addEventListener("click", async () => {
    const prompt = $("#arena-prompt").value.trim();
    if (!prompt) return;
    $("#btn-battle").disabled = true;
    $("#fighter-a").classList.remove("winner");
    $("#fighter-b").classList.remove("winner");
    $("#arena-out-a").textContent = "Racing...";
    $("#arena-out-b").textContent = "Racing...";

    let firstWinner = null;
    const runSide = async (side, modelId) => {
      const outEl = $("#arena-out-" + side);
      const tpsEl = $(`#${side}-tps`);
      const ttftEl = $(`#${side}-ttft`);
      const latEl = $(`#${side}-lat`);
      try {
        await runInference({
          modelId,
          messages: [{ role: "user", content: prompt }],
          temp: 0.7, maxTokens: 1024, topP: 1, stop: "", jsonMode: false, stream: true,
        }, (partial, stats) => {
          outEl.innerHTML = formatOutput(partial);
          tpsEl.textContent = `${stats.tps.toFixed(1)} T/s`;
          ttftEl.textContent = `${Math.round(stats.ttft * 1000)} ms`;
          latEl.textContent = `${stats.elapsed.toFixed(2)} s`;
        });
        if (!firstWinner) {
          firstWinner = side;
          $("#fighter-" + side).classList.add("winner");
        }
      } catch (err) {
        outEl.innerHTML = `<span style="color:#fb7185">Error: ${esc(err.message)}</span>`;
      }
    };

    await Promise.all([
      runSide("a", $("#arena-model-a").value),
      runSide("b", $("#arena-model-b").value),
    ]);
    $("#btn-battle").disabled = false;
  });
}

/* ---------------------------------------------------------------------
   WHISPER LAB
   --------------------------------------------------------------------- */
function drawIdleMic() {
  const c = $("#mic-canvas");
  if (!c) return;
  const ctx = c.getContext("2d");
  c.width = c.clientWidth || 600;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#262940";
  ctx.beginPath(); ctx.moveTo(0, c.height / 2); ctx.lineTo(c.width, c.height / 2); ctx.stroke();
}

async function transcribeAudio(blob, label) {
  const model = $("#whisper-model").value;
  $("#whisper-status").textContent = `Transcribing (${label}) via ${model}...`;
  const t0 = performance.now();

  if (state.apiKey && blob) {
    try {
      const fd = new FormData();
      fd.append("file", blob, "audio.webm");
      fd.append("model", model);
      const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${state.apiKey}` },
        body: fd,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const dt = ((performance.now() - t0) / 1000).toFixed(2);
      $("#whisper-output").textContent = data.text || "(empty transcript)";
      $("#whisper-meta").textContent = `${model} · ${dt}s`;
      $("#whisper-status").textContent = "Transcription complete.";
      return;
    } catch (err) {
      $("#whisper-status").textContent = `API error (${err.message}) — falling back to demo preview.`;
    }
  }

  await new Promise((r) => setTimeout(r, 380));
  const dt = ((performance.now() - t0) / 1000).toFixed(2);
  $("#whisper-output").textContent =
    `[00:00.00 -> 00:03.40] Welcome to PulseLPU Whisper Audio Lab by Arman.\n` +
    `[00:03.40 -> 00:06.10] Audio source: ${label}. Running ${model} at 216x real-time speed.`;
  $("#whisper-meta").textContent = `${model} · ${dt}s (Demo)`;
  $("#whisper-status").textContent = "Transcription complete (Demo Mode — add a Groq API key for live Whisper).";
}

function initWhisper() {
  drawIdleMic();
  $("#btn-sample-audio").addEventListener("click", () => transcribeAudio(null, "Sample Speech Clip (6.1s)"));
  $("#audio-upload").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) transcribeAudio(file, file.name);
  });

  $("#btn-mic").addEventListener("click", async () => {
    if (state.recorder && state.recorder.state === "recording") {
      state.recorder.stop();
      cancelAnimationFrame(state.micRaf);
      state.recStream.getTracks().forEach((t) => t.stop());
      $("#btn-mic").textContent = "🎙️ Record Microphone";
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.recStream = stream;
      state.recChunks = [];
      const rec = new MediaRecorder(stream);
      state.recorder = rec;
      rec.ondataavailable = (e) => { if (e.data.size > 0) state.recChunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(state.recChunks, { type: "audio/webm" });
        drawIdleMic();
        transcribeAudio(blob, "Microphone Recording");
      };
      rec.start();
      $("#btn-mic").textContent = "■ Stop Recording";
      $("#whisper-status").textContent = "Recording live audio...";

      const actx = new (window.AudioContext || window.webkitAudioContext)();
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const c = $("#mic-canvas"), ctx = c.getContext("2d");

      const draw = () => {
        if (!state.recorder || state.recorder.state !== "recording") return;
        c.width = c.clientWidth || 600;
        analyser.getByteFrequencyData(data);
        ctx.clearRect(0, 0, c.width, c.height);
        const bw = c.width / data.length;
        for (let i = 0; i < data.length; i++) {
          const h = (data[i] / 255) * (c.height - 8);
          ctx.fillStyle = "#8b5cf6";
          ctx.fillRect(i * bw, c.height - h, Math.max(2, bw - 2), h);
        }
        state.micRaf = requestAnimationFrame(draw);
      };
      draw();
    } catch (err) {
      $("#whisper-status").textContent = "Microphone access denied or unavailable: " + err.message;
    }
  });
}

/* ---------------------------------------------------------------------
   BOOT
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initTabs();
  initModal();
  syncModeBadge();
  populateModels();
  initParams();
  initStudio();
  initArena();
  initWhisper();
});
