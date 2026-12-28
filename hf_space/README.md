---
title: Aether Studio ZeroGPU Worker
emoji: 🎬
colorFrom: indigo
colorTo: purple
sdk: gradio
sdk_version: 5.20.0
app_file: app.py
pinned: false
license: apache-2.0
---

# Aether Studio — Free ZeroGPU Video Worker

Runs **Wan 2.2 TI2V-5B** (`Wan-AI/Wan2.2-TI2V-5B-Diffusers`) and **LTX-Video** (`Lightricks/LTX-Video`) on Hugging Face **ZeroGPU** (free 48 GB VRAM tier).

## Deploy for Free
1. Create a new Space on Hugging Face: https://huggingface.co/new-space
2. Select **SDK: Gradio** and **Hardware: ZeroGPU (Free)**.
3. Upload `app.py` and `requirements.txt` from this `hf_space/` folder.
4. Copy your Space URL (e.g. `https://<your-username>-aether-zerogpu.hf.space`) and set it as `WAN_ZERO_GPU_SPACE_URL` and/or `LTX_ZERO_GPU_SPACE_URL` in your Vercel Environment Variables (plus your free `HF_TOKEN`).
