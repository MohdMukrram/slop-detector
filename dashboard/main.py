import os
import re
import sys
import torch
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from peft import PeftModel

# Suppress Hugging Face warnings
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"

# Initialize FastAPI App
app = FastAPI(title="AI Slop Detector API")

# Enable CORS for local testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
BASE_MODEL_NAME = "google-bert/bert-base-cased"
LORA_MODEL_NAME = "gouwsxander/slop-detector-bert"

# Model and Tokenizer globals (loaded lazily)
model = None
tokenizer = None

def load_model_and_tokenizer():
    global model, tokenizer
    if model is not None and tokenizer is not None:
        return model, tokenizer

    print(f"[*] Initializing model on device: {DEVICE}...")
    try:
        tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL_NAME)
        base_model = AutoModelForSequenceClassification.from_pretrained(
            BASE_MODEL_NAME,
            num_labels=2
        )
        # Load PEFT LoRA adapter
        model = PeftModel.from_pretrained(base_model, LORA_MODEL_NAME)
        model = model.to(DEVICE)
        model.eval()
        print("[+] Model and tokenizer loaded successfully!")
        return model, tokenizer
    except Exception as e:
        print(f"[-] Error loading model: {e}", file=sys.stderr)
        raise RuntimeError(f"Could not load AI detector model: {e}")

# Pydantic schemas
class AnalysisRequest(BaseModel):
    text: str

class SentenceDetail(BaseModel):
    text: str
    probability: float
    is_ai: bool

class AnalysisResponse(BaseModel):
    overall_probability: float
    is_ai: bool
    sentences: list[SentenceDetail]

def split_sentences(text: str) -> list[str]:
    """Helper to split text into sentences based on punctuation."""
    # Split on periods, question marks, and exclamation marks, followed by space or newline
    raw_sentences = re.split(r'(?<=[.!?])\s+', text)
    cleaned = []
    for s in raw_sentences:
        s_clean = s.strip()
        if len(s_clean) > 5:  # Ignore very short fragments
            cleaned.append(s_clean)
    return cleaned

@app.on_event("startup")
def startup_event():
    # Warm up model on startup
    try:
        load_model_and_tokenizer()
    except Exception as e:
        print(f"[!] Warning during startup model warming: {e}")

@app.post("/api/analyze", response_model=AnalysisResponse)
async def analyze_text(request: AnalysisRequest):
    text = request.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    try:
        model_local, tokenizer_local = load_model_and_tokenizer()
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))

    # Split into sentences for detailed visual breakdown
    sentences = split_sentences(text)
    if not sentences:
        # If no sentences could be parsed, fallback to treating the entire input as one sentence
        sentences = [text]

    # Batch process all sentences
    sentence_details = []
    try:
        inputs = tokenizer_local(
            sentences,
            return_tensors="pt",
            truncation=True,
            max_length=512,
            padding=True
        )
        inputs = {k: v.to(DEVICE) for k, v in inputs.items()}

        with torch.no_grad():
            outputs = model_local(**inputs)
            # Apply softmax to get probability distributions
            probs = torch.nn.functional.softmax(outputs.logits, dim=-1)
            # Label 1 is AI-generated
            ai_probs = probs[:, 1].tolist()

        for s_text, prob in zip(sentences, ai_probs):
            sentence_details.append(SentenceDetail(
                text=s_text,
                probability=prob,
                is_ai=prob >= 0.5
            ))

        # Overall document prediction (done by classifying the entire text as a single unit)
        overall_inputs = tokenizer_local(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=512
        )
        overall_inputs = {k: v.to(DEVICE) for k, v in overall_inputs.items()}

        with torch.no_grad():
            overall_outputs = model_local(**overall_inputs)
            overall_probs = torch.nn.functional.softmax(overall_outputs.logits, dim=-1)
            overall_prob = overall_probs[0, 1].item()

        return AnalysisResponse(
            overall_probability=overall_prob,
            is_ai=overall_prob >= 0.5,
            sentences=sentence_details
        )

    except Exception as e:
        print(f"[-] Inference error: {e}", file=sys.stderr)
        raise HTTPException(status_code=500, detail=f"Inference processing failed: {e}")

# Mount static files folder to serve the web dashboard frontend
static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
if not os.path.exists(static_dir):
    os.makedirs(static_dir)

app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
