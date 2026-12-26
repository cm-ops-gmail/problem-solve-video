---
license: cc-by-4.0
language:
- bn
pipeline_tag: text-to-speech
datasets:
- sulabhkatiyar/indic-tts-mini-24k
- sulabhkatiyar/indic-tts-multilingual-prepared
- ai4bharat/Rasa
tags:
- text-to-speech
- tts
- bengali
- speech-synthesis
- on-device
- cpu
- onnx
inference: false
---

# Indic Tiny TTS: Bengali

<!-- r6:begin:summary -->
A tiny Bengali text-to-speech model: 22.5 million parameters, a female and a male voice, reads Bengali script. On FLORES-200 news sentences it makes fewer recognition errors (2.1 % CER) than 5 other open Bengali models tested. It runs 38× faster than real time on one Apple M1 CPU thread and 7× on one x86 CPU thread, with PyTorch or ONNX Runtime; no GPU needed.
<!-- r6:end:summary -->

<!-- r6:begin:collection -->
Part of the [INDIC TINY TTS MODELS](https://huggingface.co/collections/sulabhkatiyar/indic-tiny-tts-models-6aeae36f954418631a68676d) collection: 12 tiny open models, one per language, for 11 Indian languages and Indian English, with the datasets they were trained on.
<!-- r6:end:collection -->

<!-- r6:begin:traindata -->
**Training data:** [sulabhkatiyar/indic-tts-mini-24k](https://huggingface.co/datasets/sulabhkatiyar/indic-tts-mini-24k): the Bengali female and male voices of AI4Bharat Rasa, 24 kHz, derived from the full-resolution [sulabhkatiyar/indic-tts-multilingual-prepared](https://huggingface.co/datasets/sulabhkatiyar/indic-tts-multilingual-prepared).
<!-- r6:end:traindata -->

<!-- r6:begin:bench -->
## Other open Bengali models, same test

### FLORES-200 news sentences (100)

**Fewer recognition errors than these 5 open Bengali models; the same as one larger model.**

![Character error rate: this model and the other open Bengali models](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/assets/bench_flores.png)

| Model | Size | CER, % | Extra errors vs this model, points (95 % CI) | Result |
|---|---:|---:|---:|---|
| **This model** | 22.5 M | **2.10** | | |
| `ai4bharat/IndicF5` | 350.6 M | 1.70 | -0.40 [-0.79, -0.01] | theirs better |
| `ai4bharat/indic-parler-tts` | 937.8 M | 2.27 | +0.17 [-0.26, +0.59] | same |
| `ai4bharat/vits_rasa_13` | 31.3 M | 3.18 | +1.08 [+0.52, +1.68] | ours better |
| `SYSPIN/vits_Bengali_Female` + `SYSPIN/vits_Bengali_Male` | 29.1 M | 3.50 | +1.39 [+0.04, +3.69] | ours better |
| `facebook/mms-tts-ben` | 29.1 M | 4.86 | +2.76 [+1.99, +3.57] | ours better |
| `rhasspy/piper-voices` (bn_BD-google-medium) | 15.8 M | 5.48 | +3.37 [+2.63, +4.24] | ours better |
| `github.com/AI4Bharat/Indic-TTS` (bn.zip) | 65.6 M | 5.52 | +3.42 [+2.64, +4.20] | ours better |

### Held-out test sentences (300)

**Fewer recognition errors than these 4 open Bengali models.**

![Character error rate: this model and the other open Bengali models](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/assets/bench_rasa.png)

| Model | Size | CER, % | Extra errors vs this model, points (95 % CI) | Result |
|---|---:|---:|---:|---|
| **This model** | 22.5 M | **3.58** | | |
| `rhasspy/piper-voices` (bn_BD-google-medium) | 15.8 M | 7.13 | +3.54 [+2.79, +4.29] | ours better |
| `github.com/AI4Bharat/Indic-TTS` (bn.zip) | 65.6 M | 7.99 | +4.41 [+3.71, +5.17] | ours better |
| `SYSPIN/vits_Bengali_Female` + `SYSPIN/vits_Bengali_Male` | 29.1 M | 8.49 | +4.91 [+2.87, +7.15] | ours better |
| `facebook/mms-tts-ben` | 29.1 M | 9.01 | +5.42 [+4.37, +6.51] | ours better |
| *Also trained on same speaker voices:* | | | | |
| `ai4bharat/vits_rasa_13` | 31.3 M | 5.00 | +1.42 [+0.39, +2.59] | ours better |

### Larger models, same held-out sentences

- Same error rate as `ai4bharat/IndicF5` at 1/16 the size, ~180× faster on a T4
- Same error rate as `ai4bharat/indic-parler-tts` at 1/42 the size, ~123× faster on a T4

![Character error rate: this model and the larger open Bengali models, on the same sentences](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/assets/bench_big.png)

| Model | Size | Sentences | CER, % | This model, same sentences, % | Extra errors vs this model, points (95 % CI) | Result |
|---|---:|---:|---:|---:|---:|---|
| *Also trained on same speaker voices:* | | | | | | |
| `ai4bharat/IndicF5` | 350.6 M | 40 | 3.78 | 4.08 | -0.30 [-2.96, +2.95] | same |
| `ai4bharat/indic-parler-tts` | 937.8 M | 40 | 7.05 | 4.08 | +2.96 [-1.28, +9.28] | same |

CER = character error rate, lower is better; size = parameters. Method: see the Appendix.
<!-- r6:end:bench -->

<!-- r6:begin:speed -->
## Speed

| Hardware | Setting | Faster than real time | Real-time factor |
|---|---|---:|---:|
| x86 CPU (Kaggle notebook, Intel Xeon @ 2.20GHz, 4 vCPU) | PyTorch, 1 thread | **7×** | 0.136 |
| Apple M1 laptop, CPU | PyTorch, 1 thread | **38×** | 0.026 |
| NVIDIA T4 GPU | PyTorch | **62×** | 0.016 |

Real-time factor = total synthesis time ÷ total audio length over 30 held-out sentences (lower is faster).
<!-- r6:end:speed -->

<!-- r6:begin:samples -->
## Listen

Clips made by this model for sentences from the held-out evaluation set; never used in training.

**Female voice** (`voice="female"`)

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/female_1.wav"></audio>

ফোকাস গ্রুপ, বৈতনিক সমীক্ষা, অথবা মিস্ট্রি শপিং এর মতো স্বল্পমেয়াদী কাজ খুঁজে দেখুন।<br>
*Transliteration:* Phokas grup, baitanik samiksha, athaba mistri shaping er mato svalpameyadi kaj khunje dekhun.<br>
*Translation (approx.):* Look for short-term work such as focus groups, paid surveys or mystery shopping.

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/female_2.wav"></audio>

প্রথমটি ছিল উনিশে ফেব্রুয়ারি মেক্সিকো উপকূলে, আঠারোই মার্চ পানামার উপকূলে এবং পঁচিশে মার্চ আবার পানামার উপকূলে।<br>
*Transliteration:* Prathamati chhil unishe phebruyari meksiko upakule, atharoi march panamar upakule ebang panchishe march abar panamar upakule.<br>
*Translation (approx.):* The first was on 19 February off the coast of Mexico, then on 18 March off Panama, and again on 25 March off Panama.

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/female_3.wav"></audio>

বর্ষাকালটা একটু সমস্যার হয় কিন্তু অনেক বছর ধরে থেকে এখন এটা মানিয়ে নেওয়া যায়।<br>
*Transliteration:* Barshakalata ekatu samasyar hay kintu anek bachhar dhare theke ekhan eta maniye neoya jay.<br>
*Translation (approx.):* The rainy season is a bit of a problem, but after living here for many years, one gets used to it now.

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/female_4.wav"></audio>

একশো জনকে চিকিৎসার পর সুস্থ করে হাসপাতাল থেকে ছেড়ে দেওয়া হয়েছে।<br>
*Transliteration:* Ekasho janake chikitsar par susth kare hasapatal theke chhere deoya hayechhe.<br>
*Translation (approx.):* A hundred people have been treated, cured and discharged from hospital.

**Male voice** (`voice="male"`)

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/male_1.wav"></audio>

ইতিমধ্যেই আমাদের ফলাফল বেরিয়ে গেছে আর মার্কশিটও দেওয়া হয়ে গেছে।<br>
*Transliteration:* Itimadhyei amader phalaphal beriye gechhe ar markashitao deoya haye gechhe.<br>
*Translation (approx.):* Our results are already out and the mark sheets have been handed out too.

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/male_2.wav"></audio>

কেবল অংশগ্রহণকারী এবং খেলা দেখতে আগ্রহী ছাত্রছাত্রীদের আসতে হবে।<br>
*Transliteration:* Kebal angshagrahanakari ebang khela dekhate agrahi chhatrachhatrider asate habe.<br>
*Translation (approx.):* Only participants and students interested in watching the game need to come.

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/male_3.wav"></audio>

আমি কি এক নয় নয় দুই সাত সাত পিনকোডের কাছে কোভোভ্যাক্স টিকা পেতে পারি?<br>
*Transliteration:* Ami ki ek nay nay dui sat sat pinakoder kachhe kobhobhyaks tika pete pari?<br>
*Translation (approx.):* Can I get the Covovax vaccine near PIN code 199277?

<audio controls src="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/resolve/main/samples/male_4.wav"></audio>

আমার আশেপাশের সেই সমস্ত ওষুধের দোকানের তালিকা করুন, যেখানে সাধারণ ওষুধ বিক্রি হয়<br>
*Transliteration:* Amar ashepasher sei samast oshudher dokaner talika karun, jekhane sadharan oshudh bikri hay<br>
*Translation (approx.):* List all the pharmacies around me where generic medicines are sold.

If the players do not show, the files are in [samples/](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali/tree/main/samples).
<!-- r6:end:samples -->

## Quick start

```bash
pip install torch numpy safetensors huggingface_hub
```

```python
import sys
from huggingface_hub import snapshot_download

sys.path.insert(0, snapshot_download("sulabhkatiyar/indic-tiny-tts-bengali", ignore_patterns=["onnx/*"]))  # model + its small Python package
from indic_tiny_tts import TinyTTS

tts = TinyTTS.from_pretrained("sulabhkatiyar/indic-tiny-tts-bengali")  # uses the NVIDIA GPU if there is one, else the CPU
wav = tts.synthesize("নমস্কার! আজকের আবহাওয়া খুব সুন্দর।", voice="female")
tts.save_wav(wav, "hello.wav")
```

`wav` is a NumPy array of 24 kHz audio. `voice` is `"female"` or `"male"`. Optional: `speed=1.2` speaks faster, and `seed=0` gives the same output every time.

### Choose where it runs

```python
tts = TinyTTS.from_pretrained("sulabhkatiyar/indic-tiny-tts-bengali", device="cpu")               # any computer
tts = TinyTTS.from_pretrained("sulabhkatiyar/indic-tiny-tts-bengali", device="cuda")              # NVIDIA GPU
tts = TinyTTS.from_pretrained("sulabhkatiyar/indic-tiny-tts-bengali", device="cpu", threads=1)    # Mac with Apple silicon (fastest there)
```

On a Mac, `device="mps"` (the Apple GPU) also works, but for a model this small the CPU with one thread is faster.

### Without PyTorch (ONNX Runtime)

The `onnx/` folder holds the same model as three ONNX graphs. This path needs only NumPy and ONNX Runtime:

```bash
pip install onnxruntime numpy huggingface_hub
```

```python
import sys
from huggingface_hub import snapshot_download

folder = snapshot_download("sulabhkatiyar/indic-tiny-tts-bengali", ignore_patterns=["*.safetensors"])
sys.path.insert(0, folder)
from indic_tiny_tts import TinyTTSOnnx

tts = TinyTTSOnnx.from_pretrained(folder)
wav = tts.synthesize("নমস্কার! আজকের আবহাওয়া খুব সুন্দর।", voice="male")
tts.save_wav(wav, "hello.wav")
```

### Install as a package (optional)

This adds an `indic-tiny-tts` command:

```bash
hf download sulabhkatiyar/indic-tiny-tts-bengali --local-dir indic-tiny-tts-bengali
pip install ./indic-tiny-tts-bengali
indic-tiny-tts "নমস্কার! আজকের আবহাওয়া খুব সুন্দর।" --model ./indic-tiny-tts-bengali --voice male -o hello.wav
```

<!-- r6:begin:speedcode -->
### Measure the speed

Inside the downloaded folder:

```bash
python -m indic_tiny_tts.latency --model . --device cpu --threads 1
python -m indic_tiny_tts.latency --model . --backend onnx --threads 4   # the ONNX version
```
<!-- r6:end:speedcode -->

## Details

| | |
|---|---|
| Language | Bengali (Bengali script) |
| Voices | `female`, `male` |
| Audio | 24 kHz, mono |
| Size | 22.5 million parameters (about 90 MB per format: PyTorch or ONNX) |
| Runs on | CPU (Windows, Linux, Mac), NVIDIA GPU (CUDA), Apple silicon |
| Needs | Python 3.9+ and PyTorch, or ONNX Runtime. No eSpeak or other system packages. |
| Text front end | latin-read-v1.5, runtime 0.4.4; weights unchanged |

**Changelog.**

- 2026-12-05: runtime 0.4.4 (text front end `latin-read-v1.5`). More written forms of dates, times and currency signs are read, such as `2024-05-12` and `€5` (see the numbers list under Good to know). A new opt-in setting, `"romanised": "auto"`, reads code-mixed text word by word, and the romanised-input tables for this language are rebuilt. The model weights are unchanged. The licence notes now also cover Aksharantar (CC BY 4.0) in the romanised-input tables and Unicode CLDR data (Unicode License v3) in the number-reading tables (see Licence).
- 2026-12-03: runtime 0.4.3 (text front end `latin-read-v1.4`). More written forms of English words, acronyms, units, numbers and web addresses are read. An opt-in option for romanised input is added (off by default). The model weights are unchanged. The package ships romanised-input tables derived from the Dakshina dataset v1.0, licensed CC BY-SA 4.0 (see Licence).

## How good is it?

On held-out sentences a speech recogniser understood this model about as well as the real recordings: 3.58 % vs 3.34 % of characters misheard.

## Good to know

- **Bengali script, English words and acronyms.** The model reads Bengali script. English words in Latin letters (`hello`) are converted to Bengali script (`হ্যালো`) by a lookup table and fallback rules, then spoken. Acronyms are read as words (`ISRO` becomes `ইসরো`) or letter by letter (`BJP` becomes `বি জে পি`), `4G` becomes `ফোর জি`, and a web address such as `amazon.in` is read with the word for the dot (`অ্যামাজন ডট ইন`). The spelling can still differ from what you expect, so write a word in Bengali script if it matters. Romanised Bengali typed in Latin letters is not converted by default; the opt-in setting `"romanised": "native"` in the `frontend` block of `config.json` writes it in Bengali script first, word by word, from lookup tables (off by default). The opt-in setting `"romanised": "auto"` handles code-mixed text word by word: romanised Bengali words are written in Bengali script and English words in the same line are read as English.
- **Numbers, dates and units are read out in Bengali:** `25` becomes পঁচিশ, `3.5%` becomes তিন দশমিক পাঁচ শতাংশ, `₹500` becomes পাঁচশো টাকা, `10:30` becomes দশটা ত্রিশ মিনিট, `12/05/2024` becomes বারো মে দুই হাজার চব্বিশ, `12/05` becomes বারো মে, `5th` becomes পঞ্চম, `5 km` becomes পাঁচ কিলোমিটার, `₹5K` becomes পাঁচ হাজার টাকা, `2024-05-12` becomes বারো মে দুই হাজার চব্বিশ, `10:30:45` becomes দশটা ত্রিশ মিনিট পঁয়তাল্লিশ সেকেন্ড, `€5` becomes পাঁচ ইউরো and `5 pm` becomes বিকাল পাঁচটা. Ten or more digits in a row, such as `9876543210`, are read digit by digit. Not read correctly, so write these in words: a phone number split by spaces or hyphens (read as separate whole numbers), `12/5` (single digits), a minus sign (not read) and other currency signs such as `₽` (skipped). A `টায়` typed after a time is read as an extra word: `5:00 টায়` becomes পাঁচটা টায়.
- **Long text is fine.** It is split into sentences at `।`, `?`, `!` and `.`, which are spoken one after another.
- **Style:** a calm reading voice. The model learned from about 36 hours of studio speech by two speakers.
- **Speaking rate:** each voice has a default speed matched to its speaker on held-out data (`length_scale` in `config.json`: bn_F 1.005, bn_M 1.003). `speed=` scales it further.
- **Please use it responsibly.** Do not use it to pass yourself off as the original speakers or to mislead people.

## Training data and credits

- **Voices: the Rasa dataset by AI4Bharat** ([ai4bharat/Rasa](https://huggingface.co/datasets/ai4bharat/Rasa)), licence CC-BY-4.0. We used the Bengali female (18.9 h) and male (17.0 h) speakers: the read, conversation and command recordings, leaving out the emotional ones. Our changes: audio resampled from 48 kHz to 24 kHz; clips shorter than 0.5 s or longer than 20 s left out; text normalised (for example, numbers written out in words); training clips that a speech recogniser could not match to their text (character error rate above 25 %, or a length mismatch) left out: 1.47 % of the female and 0.46 % of the male clips. Prepared data: [sulabhkatiyar/indic-tts-mini-24k](https://huggingface.co/datasets/sulabhkatiyar/indic-tts-mini-24k) (revision `8fe16c93`).
- **Vocoder:** [Vocos](https://github.com/gemelo-ai/vocos), with the pretrained [charactr/vocos-mel-24khz](https://huggingface.co/charactr/vocos-mel-24khz) weights used unchanged (MIT licence; trained by its authors on LibriTTS).
- **Model design:** based on [Matcha-TTS](https://github.com/shivammehta25/Matcha-TTS) (MIT licence). The acoustic model (8.9 million parameters) reads characters directly (no phonemiser) and was trained from scratch on the data above for 125,000 steps (batch 32, about 10 hours on one NVIDIA T4); the released weights are the averaged (EMA) weights at that step.
- **Number reading:** word tables adapted from AI4Bharat's [indic-numtowords](https://github.com/AI4Bharat/indic-numtowords) (MIT licence).
- **Latin-word lookup table** (`indic_tiny_tts/textnorm/_translit/`; not part of the model weights): its spellings come from AI4Bharat [IndicXlit](https://github.com/AI4Bharat/IndicXlit) (MIT licence), the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (BSD-style licence), letter names and hand-written entries. Licence notices: `indic_tiny_tts/textnorm/_translit/NOTICE`.
- **Speech corpora behind the Bengali table:** its word list and some spelling choices also draw on transcripts of the corpora below. Their terms differ; check each source.
  - Latin-script words found in Bengali transcripts: SPRING-INX (SPRING Lab, IIT Madras), MUCS 2021 code-switching (OpenSLR 104), Spoken Tutorial (AI4Bharat release), Mann Ki Baat (AI4Bharat release), FLEURS (Google), OpenSLR 53, Vaani (ARTPARK-IISc).
  - Frequent English words, from English transcripts: NPTEL lectures (AI4Bharat release), LibriSpeech, Multilingual LibriSpeech, VoxPopuli, IndicTTS-English (SPRING Lab, IIT Madras), The People's Speech (MLCommons), Common Voice (Mozilla), Vaani (ARTPARK-IISc), FLEURS (Google). Hand-written lists of common terms and acronyms were added too.
  - Spelling choices, using word counts in Bengali training transcripts: IndicVoices (AI4Bharat), SPRING-INX (SPRING Lab, IIT Madras), OpenSLR 53, Vaani (ARTPARK-IISc), RESPIN (IISc), Kathbath (AI4Bharat), Common Voice (Mozilla), MUCS 2021 code-switching (OpenSLR 104), Spoken Tutorial (AI4Bharat release), Mann Ki Baat (AI4Bharat release), Shrutilipi (AI4Bharat), FLEURS (Google).
  - The package also contains the tables for the other ten Indian languages; each model card names the corpora for its own language.
- **Evaluation tools:** AI4Bharat IndicConformer (speech recognition) and SpeechBrain ECAPA (speaker similarity).

## Licence

- Acoustic model weights (`model.safetensors`, `onnx/text_encoder.onnx`, `onnx/flow_decoder.onnx`): **CC-BY-4.0**. You may use them, also commercially, if you give credit to this model and to the Rasa dataset (see Citation).
- Vocoder weights (`vocoder.safetensors`, `onnx/vocoder.onnx`): the unchanged pretrained Vocos weights, **MIT** licence by their authors.
- Code (`indic_tiny_tts/`): **MIT**, except `indic_tiny_tts/textnorm/_data/romanised/` (romanised-input tables derived from the Dakshina dataset v1.0 and Aksharantar, **CC BY-SA 4.0**; see its NOTICE). Romanised input is opt-in and off by default.
- Details and third-party notices: [LICENSE.md](LICENSE.md).

## Citation

If you use this model, please cite it:

```bibtex
@misc{katiyar2026indictinyttsbengali,
  author       = {Sulabh Katiyar},
  title        = {Indic Tiny TTS: Bengali},
  year         = {2026},
  publisher    = {Hugging Face},
  howpublished = {\url{https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali}}
}
```

Please also cite the dataset and the work it builds on:

```bibtex
@inproceedings{ai4bharat2024rasa,
  author    = {Praveen Srinivasa Varadhan and Ashwin Sankar and Giri Raju and Mitesh M. Khapra},
  title     = {{Rasa: Building Expressive Speech Synthesis Systems for Indian Languages in Low-resource Settings}},
  booktitle = {Proc. INTERSPEECH 2024},
  year      = {2024}
}

@inproceedings{mehta2024matcha,
  author    = {Shivam Mehta and Ruibo Tu and Jonas Beskow and {\'E}va Sz{\'e}kely and Gustav Eje Henter},
  title     = {{Matcha-TTS}: A fast {TTS} architecture with conditional flow matching},
  booktitle = {Proc. ICASSP 2024},
  year      = {2024}
}

@inproceedings{siuzdak2024vocos,
  author    = {Hubert Siuzdak},
  title     = {Vocos: Closing the gap between time-domain and Fourier-based neural vocoders for high-quality audio synthesis},
  booktitle = {Proc. ICLR 2024},
  year      = {2024}
}
```

<!-- r6:begin:appendix -->
## Appendix: how we evaluated

Every model spoke the same text: 300 held-out test sentences from both voices, never used in training, and 100 FLORES-200 news sentences. A speech recognition model (AI4Bharat IndicConformer-600M) transcribed each clip, and the score is its character error rate (CER). A paired bootstrap 95 % confidence interval of the CER difference over the same sentences decides each result: better when the whole interval favours this model, the same when it includes zero, worse when it favours the other model. The larger models read the first 40 of the held-out sentences (20 per voice) unless the table shows a larger number, and all 100 FLORES-200 sentences.
<!-- r6:end:appendix -->
