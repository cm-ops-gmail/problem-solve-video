# Bangladeshi Bangla voice (female)

Made from [EMTIAZZ/bangladeshi-bangla-tts-vits](https://huggingface.co/EMTIAZZ/bangladeshi-bangla-tts-vits) by Emtiaz Uddin Ahmed, licence Apache 2.0 (https://www.apache.org/licenses/LICENSE-2.0).

Changes: only the speaking part is kept, converted to ONNX in two files, with the weights stored as 16-bit numbers.

- `words.onnx`: letters and noise in; mean, spread and length of every letter out
- `sound.onnx`: the drawn-out letters in, the sound (22,050 Hz) out
- `letters.json`: the letters the voice knows, in their order
