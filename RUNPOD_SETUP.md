# Deploying Wan 2.2 on RunPod Serverless + Vercel

## 1. Deploy the RunPod Serverless GPU Worker

1. Build and push the Docker image in `worker/`:
   ```bash
   cd worker
   docker build -t <your-dockerhub-user>/aether-wan22-worker:latest .
   docker push <your-dockerhub-user>/aether-wan22-worker:latest
   ```
2. In **RunPod Console → Serverless → New Endpoint**:
   - **Container Image:** `<your-dockerhub-user>/aether-wan22-worker:latest`
   - **GPU:** `24 GB` or `48 GB` VRAM (e.g. RTX 4090 24GB / A6000 48GB / A100 80GB)
   - **Container Disk:** `30 GB`+ (or attach a Network Volume at `/runpod-volume` for cached Hugging Face weights)
   - **Environment Variables on RunPod:**
     - `WAN_MODEL_ID=Wan-AI/Wan2.2-T2V-A14B-Diffusers` (or `Wan-AI/Wan2.2-TI2V-5B-Diffusers` for 24GB GPUs)
3. Copy your **Endpoint ID** (e.g. `abc123xyz`) and your **RunPod API Key** (from **RunPod Settings → API Keys**).

## 2. Configure Vercel Environment Variables

In **Vercel → Project Settings → Environment Variables**, add:

- `RUNPOD_API_KEY` = your RunPod API key
- `RUNPOD_ENDPOINT_ID` = your RunPod Serverless Endpoint ID
- `WAN_MODEL_ID` = `Wan-AI/Wan2.2-T2V-A14B-Diffusers` (must match your RunPod worker)

Then **Redeploy** your Vercel project. Never prefix these with `VITE_`—they stay strictly server-side.
