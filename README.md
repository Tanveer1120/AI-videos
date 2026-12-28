# Aether Studio — Professional AI Video Generation Platform

A modular, full-stack AI video generation platform built with **React + TypeScript + Tailwind CSS**, **Node.js + Express + SQLite**, **FFmpeg**, and pluggable open-weight model adapters (**Wan 2.2**, **LTX-Video**, **HunyuanVideo**, and external HTTP inference providers).

## Key Features

- **Text-to-Video & Image-to-Video**: Upload JPG/PNG/WebP reference images or craft detailed natural-language prompts.
- **AI Prompt Enhancer**: Expands basic prompts with camera movement, lens optics, lighting, and style modifiers (supports OpenAI, Gemini, Ollama, or built-in cinematic rules).
- **11-Category Video Style Library**: Realistic, Cinematic, Animation, Artistic, Fantasy, Sci-Fi, Gaming, Documentary, Social Media, Commercial, Horror & Thriller — plus Style Mixing and Custom Styles.
- **8 Seconds to 5 Minutes (Multi-Scene Engine)**: Breaks long prompts into structured scenes, maintains continuity via last-frame extraction, and stitches clips seamlessly with FFmpeg.
- **Capability-Driven Settings**: Dynamically adapts Aspect Ratio, Resolution (480p–4K), FPS, Camera Movement/Angle, Lighting, Motion Intensity, and Seed to what the selected model actually supports.
- **Timeline & Video Editor**: Reorder scenes, trim clips, regenerate individual scenes, attach audio (MP3/WAV/M4A/OGG), edit subtitles, and export clean, **watermark-free MP4s**.
- **No Fake Generation**: Never simulates video generation with timers or static sample clips. Clearly reports model availability and setup instructions when a GPU worker or provider is not configured.

## Quick Start

1. Copy `.env.example` to `.env` and configure at least one video inference backend (or LLM key for prompt enhancement):
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```
3. Start both backend (`:4000`) and frontend (`:5173`):
   ```bash
   npm run dev
   ```

## Optional Local GPU Inference Worker

To run open-weight models (**Wan 2.2**, **LTX-Video**, **HunyuanVideo**) on your own NVIDIA CUDA GPU:
```bash
cd worker
pip install -r requirements.txt
uvicorn inference_server:app --host 0.0.0.0 --port 8001
```
Then set `WAN_API_URL=http://localhost:8001` (or `LTX_API_URL` / `HUNYUAN_API_URL`) in `.env`.
