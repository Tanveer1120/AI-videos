"""
Official RunPod Serverless Worker for Wan 2.2 (plus LTX-Video & HunyuanVideo)
=============================================================================
Accepts RunPod Serverless jobs:
  {
    "input": {
      "model_id": "Wan-AI/Wan2.2-T2V-A14B-Diffusers",
      "mode": "text-to-video" | "image-to-video",
      "prompt": "...",
      "negative_prompt": "...",
      "duration_seconds": 8,
      "width": 1280,
      "height": 720,
      "fps": 24,
      "seed": 42,
      "image_base64": "..."
    }
  }
Returns:
  {
    "video_base64": "...",
    "seed": 42,
    "duration_seconds": 8,
    "model_id": "..."
  }
"""

import base64
import io
import os
import tempfile
import traceback

import runpod
import torch
from diffusers.utils import export_to_video
from PIL import Image

_PIPELINES = {}


def _load_pipeline(model_id: str, has_image: bool):
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is not available on this RunPod worker.")

    key = f"{model_id}:{'i2v' if has_image else 't2v'}"
    if key in _PIPELINES:
        return _PIPELINES[key]

    dtype = torch.bfloat16
    lower = model_id.lower()

    if "ltx" in lower:
        from diffusers import LTXPipeline

        repo = model_id if "/" in model_id else os.getenv("LTX_HF_REPO", "Lightricks/LTX-Video")
        pipe = LTXPipeline.from_pretrained(repo, torch_dtype=dtype)
    elif "hunyuan" in lower:
        from diffusers import HunyuanVideoPipeline

        repo = (
            model_id
            if "/" in model_id
            else os.getenv("HUNYUAN_HF_REPO", "hunyuanvideo-community/HunyuanVideo")
        )
        pipe = HunyuanVideoPipeline.from_pretrained(repo, torch_dtype=dtype)
    else:
        repo = (
            model_id
            if "/" in model_id
            else os.getenv("WAN_MODEL_ID", "Wan-AI/Wan2.2-T2V-A14B-Diffusers")
        )
        if has_image:
            from diffusers import WanImageToVideoPipeline

            i2v_repo = os.getenv("WAN_I2V_MODEL_ID", repo)
            pipe = WanImageToVideoPipeline.from_pretrained(i2v_repo, torch_dtype=dtype)
        else:
            from diffusers import WanPipeline

            pipe = WanPipeline.from_pretrained(repo, torch_dtype=dtype)

    pipe.enable_model_cpu_offload()
    if hasattr(pipe, "vae") and hasattr(pipe.vae, "enable_tiling"):
        pipe.vae.enable_tiling()

    _PIPELINES[key] = pipe
    return pipe


def handler(job):
    job_input = job.get("input", {})
    prompt = (job_input.get("prompt") or "").strip()
    if not prompt:
        return {"error": "Missing 'prompt' in job input."}

    model_id = job_input.get("model_id") or os.getenv(
        "WAN_MODEL_ID", "Wan-AI/Wan2.2-T2V-A14B-Diffusers"
    )
    negative_prompt = job_input.get("negative_prompt") or None
    duration_seconds = int(job_input.get("duration_seconds") or 5)
    width = int(job_input.get("width") or 1280)
    height = int(job_input.get("height") or 720)
    fps = int(job_input.get("fps") or 16)
    seed = job_input.get("seed")
    image_b64 = job_input.get("image_base64")

    try:
        pipe = _load_pipeline(model_id, has_image=bool(image_b64))
        generator = torch.Generator(device="cuda")
        if seed is not None:
            generator = generator.manual_seed(int(seed))

        num_frames = max(17, min(129, duration_seconds * fps))
        kwargs = {
            "prompt": prompt,
            "negative_prompt": negative_prompt,
            "width": width,
            "height": height,
            "num_frames": num_frames,
            "num_inference_steps": int(job_input.get("steps") or 30),
            "generator": generator,
        }

        if image_b64:
            img_bytes = base64.b64decode(image_b64)
            kwargs["image"] = Image.open(io.BytesIO(img_bytes)).convert("RGB")

        result = pipe(**{k: v for k, v in kwargs.items() if v is not None})
        frames = result.frames[0]

        with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as tmp:
            tmp_path = tmp.name

        export_to_video(frames, tmp_path, fps=fps)
        with open(tmp_path, "rb") as f:
            video_b64 = base64.b64encode(f.read()).decode("utf-8")
        os.remove(tmp_path)

        return {
            "video_base64": video_b64,
            "seed": seed,
            "duration_seconds": duration_seconds,
            "model_id": model_id,
        }
    except Exception as exc:
        traceback.print_exc()
        return {"error": str(exc)}


if __name__ == "__main__":
    runpod.serverless.start({"handler": handler})
