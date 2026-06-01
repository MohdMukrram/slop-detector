# /// script
# dependencies = [
#   "transformers>=4.40.0",
#   "torch",
#   "peft",
#   "accelerate",
# ]
# ///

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

text_human = "The Treaty of Portsmouth formally ended the 1904–05 Russo-Japanese War. It was signed on September 5, 1905."
text_ai = "Furthermore, it is highly crucial to note that the intricate aspects of the Russo-Japanese War were subsequently brought to a definitive resolution through the signing of the Treaty of Portsmouth on September 5, 1905."

def classify(text):
    inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.nn.functional.softmax(outputs.logits, dim=-1)
    return probs[0].tolist()

print("\n[*] Testing human text:")
print(f"Text: '{text_human}'")
print(f"Probabilities (Human, AI): {classify(text_human)}")

print("\n[*] Testing AI text:")
print(f"Text: '{text_ai}'")
print(f"Probabilities (Human, AI): {classify(text_ai)}")
