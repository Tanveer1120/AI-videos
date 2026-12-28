"""
Free Hugging Face ZeroGPU Gradio Worker for Aether Studio
Supports:
  - Wan-AI/Wan2.2-TI2V-5B-Diffusers (Text-to-Video & Image-to-Video, fits ZeroGPU 48GB VRAM)
  - Lightricks/LTX-Video (Fast DiT Text-to-Video & Image-to-Video)
Exposes /gradio_api/call/generate for Aether Studio's backend.
"""

import os
import tempfile
import gradio as gr
import spaces
import torch
from diffusers.utils import export_to_video

_PIPELINES = {}


def _get_pipeline(model_id: str, has_image: bool):
    key = f"{model_id}:{'i2v' if has_image else 't2v'}"
    if key in _PIPELINES:
        return _PIPELINES[key]

    dtype = torch.bfloat16
    if "ltx" in model_id.lower():
        from diffusers import LTXPipeline

        pipe = LTXPipeline.from_pretrained("Lightricks/LTX-Video", torch_dtype=dtype)
    else:
        repo = model_id if "/" in model_id else "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
        if has_image:
            from diffusers import WanImageToVideoPipeline

            pipe = WanImageToVideoPipeline.from_pretrained(repo, torch_dtype=dtype)
        else:
            from diffusers import WanPipeline

            pipe = WanPipeline.from_pretrained(repo, torch_dtype=dtype)

    pipe.to("cuda")
    if hasattr(pipe, "vae") and hasattr(pipe.vae, "enable_tiling"):
        pipe.vae.enable_tiling()

    _PIPELINES[key] = pipe
    return pipe


@spaces.GPU(duration=60)
def generate(
    model_id: str,
    prompt: str,
    negative_prompt: str,
    duration_seconds: int,
    width: int,
    height: int,
    fps: int,
    seed: int,
    reference_image,
):
    if not prompt or not prompt.strip():
        raise gr.Error("Prompt is required.")

    pipe = _get_pipeline(model_id, has_image=reference_image is not None)
    generator = torch.Generator(device="cuda")
    if seed is not None and int(seed) >= 0:
        generator = generator.manual_seed(int(seed))

    # Clamp frames/resolution to stay within ZeroGPU's 60s execution window
    safe_w = min(int(width or 832), 832)
    safe_h = min(int(height or 480), 480)
    safe_fps = min(int(fps or 16), 24)
    num_frames = max(17, min(81, int(duration_seconds or 5) * safe_fps))

    kwargs = {
        "prompt": prompt.strip(),
        "negative_prompt": negative_prompt.strip() if negative_prompt else None,
        "width": safe_w,
        "height": safe_h,
        "num_frames": num_frames,
        "num_inference_steps": 24,
        "generator": generator,
    }
    if reference_image is not None:
        kwargs["image"] = reference_image.convert("RGB")

    output = pipe(**{k: v for k, v in kwargs.items() if v is not None})
    frames = output.frames[0]

    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".mp4")
    tmp.close()
    export_to_video(frames, tmp.name, fps=safe_fps)
    return tmp.name


demo = gr.Interface(
    fn=generate,
    inputs=[
        gr.Dropdown(
            choices=["Wan-AI/Wan2.2-TI2V-5B-Diffusers", "Lightricks/LTX-Video"],
            value="Wan-AI/Wan2.2-TI2V-5B-Diffusers",
            label="Model",
        ),
        gr.Textbox(label="Prompt"),
        gr.Textbox(label="Negative Prompt", value=""),
        gr.Slider(4, 8, value=5, step=1, label="Duration (s)"),
        gr.Number(value=832, label="Width"),
        gr.Number(value=480, label="Height"),
        gr.Number(value=16, label="FPS"),
        gr.Number(value=-1, label="Seed (-1 = random)"),
        gr.Image(type="pil", label="Reference Image (Optional)"),
    ],
    outputs=gr.Video(label="Generated Video"),
    api_name="generate",
    title="Aether Studio — Free ZeroGPU Video Worker",
)

if __name__ == "__main__":
    demo.launch()
