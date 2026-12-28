"""
Self-Hosted Open-Weight AI Video Inference Worker
Supports Wan 2.2, LTX-Video, and HunyuanVideo via HuggingFace Diffusers on CUDA GPUs.

Run:
  pip install -r requirements.txt
  uvicorn inference_server:app --host 0.0.0.0 --port 8001
"""

import base64
import io
import os
import tempfile
from typing import Optional

import torch
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from PIL import Image
from pydantic import BaseModel

app = FastAPI(title="Aether Studio GPU Video Worker")

_pipelines = {}


class GenerateRequest(BaseModel):
    model_id: str
    mode: str = "text-to-video"
    prompt: str
    negative_prompt: str = ""
    duration_seconds: int = 5
    width: int = 1280
    height: int = 720
    fps: int = 24
    quality: str = "standard"
    seed: Optional[int] = None
    reference_image_base64: Optional[str] = None


def _get_pipeline(model_id: str):
    if not torch.cuda.is_available():
        raise HTTPException(
            status_code=503,
            detail="CUDA GPU not detected on this host. Open-weight video diffusion requires an NVIDIA CUDA GPU.",
        )

    if model_id in _pipelines:
        return _pipelines[model_id]

    dtype = torch.bfloat16
    if model_id == "ltx-video":
        from diffusers import LTXPipeline

        repo = os.getenv("LTX_HF_REPO", "Lightricks/LTX-Video")
        pipe = LTXPipeline.from_pretrained(repo, torch_dtype=dtype)
    elif model_id == "hunyuan-video":
        from diffusers import HunyuanVideoPipeline

        repo = os.getenv("HUNYUAN_HF_REPO", "hunyuanvideo-community/HunyuanVideo")
        pipe = HunyuanVideoPipeline.from_pretrained(repo, torch_dtype=dtype)
    else:
        from diffusers import WanPipeline

        repo = os.getenv("WAN_HF_REPO", "Wan-AI/Wan2.1-T2V-1.3B-Diffusers")
        pipe = WanPipeline.from_pretrained(repo, torch_dtype=dtype)

    pipe.enable_model_cpu_offload()
    _pipelines[model_id] = pipe
    return pipe


@app.get("/health")
def health():
    return {
        "status": "ok",
        "cuda_available": torch.cuda.is_available(),
        "device": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "cpu",
    }


@app.post("/generate")
def generate(req: GenerateRequest):
    from diffusers.utils import export_to_video

    pipe = _get_pipeline(req.model_id)
    generator = torch.Generator(device="cuda")
    if req.seed is not None:
        generator = generator.manual_seed(req.seed)

    num_frames = max(17, min(161, req.duration_seconds * req.fps))
    steps = 20 if req.quality == "draft" else 45 if req.quality == "high" else 30

    kwargs = {
        "prompt": req.prompt,
        "negative_prompt": req.negative_prompt or None,
        "width": req.width,
        "height": req.height,
        "num_frames": num_frames,
        "num_inference_steps": steps,
        "generator": generator,
    }

    if req.reference_image_base64:
        img_bytes = base64.b64decode(req.reference_image_base64)
        kwargs["image"] = Image.open(io.BytesIO(img_bytes)).convert("RGB")

    output = pipe(**{k: v for k, v in kwargs.items() if v is not None})
    frames = output.frames[0]

    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".mp4")
    tmp.close()
    export_to_video(frames, tmp.name, fps=req.fps)
    return FileResponse(tmp.name, media_type="video/mp4", filename="clip.mp4")
