FROM runpod/pytorch:2.4.0-py3.11-cuda12.4.1-devel-ubuntu22.04

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY runpod_handler.py .

ENV HF_HOME=/runpod-volume/huggingface
ENV WAN_MODEL_ID=Wan-AI/Wan2.2-T2V-A14B-Diffusers

CMD ["python", "-u", "runpod_handler.py"]
