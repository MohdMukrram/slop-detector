# /// script
# dependencies = [
#   "transformers>=4.40.0",
#   "torch",
#   "peft",
#   "accelerate",
# ]
# ///

import json
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from peft import PeftModel
import torch

base_model_name = "google-bert/bert-base-cased"
lora_model_name = "gouwsxander/slop-detector-bert"

print("[*] Loading base model...")
base_model = AutoModelForSequenceClassification.from_pretrained(
    base_model_name,
    num_labels=2
)

print("[*] Loading LoRA model...")
model = PeftModel.from_pretrained(base_model, lora_model_name)
model.eval()

print("[*] Loading tokenizer...")
tokenizer = AutoTokenizer.from_pretrained(base_model_name)

def classify(text):
    inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.nn.functional.softmax(outputs.logits, dim=-1)
    return probs[0].tolist()

# Read some examples from wikipedia.jsonl
print("\n[*] Loading data sample from wikipedia.jsonl...")
with open("data/wikipedia.jsonl", "r", encoding="utf-8") as f:
    for i in range(3):
        line = f.readline()
        if not line:
            break
        data = json.loads(line)
        human_txt = data["human_text"]
        ai_txt = data["ai_text"]
        
        print(f"\n--- SAMPLE {i+1} ---")
        h_prob = classify(human_txt)
        print(f"Human Text length: {len(human_txt)}")
        print(f"Human Text: '{human_txt[:100]}...'")
        print(f"Human Text prediction (Human, AI): {h_prob}")
        
        ai_prob = classify(ai_txt)
        print(f"AI Text length: {len(ai_txt)}")
        print(f"AI Text: '{ai_txt[:100]}...'")
        print(f"AI Text prediction (Human, AI): {ai_prob}")
