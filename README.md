# PulseLPU — Groq LLM Playground & Battle Arena

**PulseLPU** is an ultra-fast, client-side LLM Playground, Multi-Model Battle Arena, Chain-of-Thought Inspector, and Whisper Audio Lab powered by Groq's Language Processing Units (LPUs).

Built by **Arman** ([@gvtd6485-creator](https://github.com/gvtd6485-creator)).

---

## ⚡ Features

- **🚀 LLM Studio**: Interactive playground with live token streaming, Markdown formatting, code block rendering, and `<think>` chain-of-thought inspector.
- **⚔️ Speed Battle Arena**: Race two LLMs head-to-head on identical prompts with real-time telemetry metrics (T/s, TTFT, Latency) and automatic winner detection.
- **🎙️ Whisper Audio Lab**: Transcribe speech in real-time with microphone recording (live frequency waveform visualizer), audio file upload, or sample test clips.
- **🎨 Theme Customizer**: Includes a sleek Cyber Violet theme by default, with built-in switching between **Electric Cyan**, **Matrix Emerald**, and **Sunset Amber**.
- **📊 Real-time Telemetry Bar**: Live throughput ($T/s$), Time-To-First-Token ($TTFT$), total latency, token counter, and estimated inference cost.
- **🔑 Dual Mode Engine**:
  - **Demo Simulator Mode**: Out-of-the-box experience simulating Groq LPU inference at hundreds of tokens per second without needing an API key.
  - **Live Groq API Mode**: Paste your Groq API key (`gsk_...`) to execute live inference against real Groq hardware directly from your browser. Key is safely kept in your local browser storage.

---

## 🤖 Supported Models

| Model | Parameters / Specs | Context Window | Speed (LPU) |
| :--- | :--- | :--- | :--- |
| **Llama 3.3 70B Versatile** | Meta's flagship versatile open-weights model | 128k | ~295 T/s |
| **Llama 3.1 8B Instant** | Ultra-high throughput lightweight model | 128k | ~760 T/s |
| **DeepSeek R1 Distill 70B** | DeepSeek reasoning distillation model | 128k | ~270 T/s |
| **Qwen QwQ 32B** | Open reasoning model | 128k | ~420 T/s |
| **Gemma 2 9B IT** | Google's open instruction-tuned model | 8k | ~560 T/s |
| **Mixtral 8x7B 32k** | Mistral Sparse Mixture-of-Experts | 32k | ~510 T/s |
| **Whisper Large v3 Turbo** | Multilingual speech transcription (216x real-time) | - | Audio |

---

## 🛠️ Quick Start

This project is 100% static client-side (HTML5, CSS3, ES6 JavaScript) and requires no build step.

### 1. Run Locally

You can open `index.html` directly in your browser, or start a simple local server:

```bash
# Using Python
python3 -m http.server 8000

# Using Node.js
npx serve .
```

Then visit `http://localhost:8000` in your web browser.

### 2. Deploy to Vercel / GitHub Pages

- **Vercel**: Run `vercel` or link your GitHub repository to Vercel for instant deployment.
- **GitHub Pages**: Go to **Settings** > **Pages** in your repository and set Branch to `main` and folder to `/ (root)`.

---

## 👨‍💻 Author

- **Arman**
- GitHub: [@gvtd6485-creator](https://github.com/gvtd6485-creator)
