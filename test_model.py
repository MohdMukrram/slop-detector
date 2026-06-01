# /// script
# dependencies = [
#   "transformers>=4.40.0",
#   "torch",
#   "peft",
#   "accelerate",
# ]
# ///

from transformers import pipeline

print("[*] Instantiating classifier pipeline...")
classifier = pipeline(
    "text-classification",
    model="gouwsxander/slop-detector-bert",
)

text_human = "The Treaty of Portsmouth formally ended the 1904–05 Russo-Japanese War. It was signed on September 5, 1905."
text_ai = "Furthermore, it is highly crucial to note that the intricate aspects of the Russo-Japanese War were subsequently brought to a definitive resolution through the signing of the Treaty of Portsmouth on September 5, 1905."

print("\n[*] Testing human text:")
print(f"Text: '{text_human}'")
print(classifier(text_human))

print("\n[*] Testing AI text:")
print(f"Text: '{text_ai}'")
print(classifier(text_ai))
