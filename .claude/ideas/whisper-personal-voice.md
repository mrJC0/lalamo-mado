---
feature: whisper-personal-voice
status: research
created: 2026-12-02
---
# Whisper trained to one voice — findings

## Question
Can the Local engine's Whisper be trained on this reviewer's own voice (Czech, Czech-accented English, technical terms mixed in) so that it hears them better than the stock model does?
Plan 09 parks this as step 7: an opt-in corpus first, then a LoRA adapter merged and converted to ggml.
This report checks that idea against published results and against this PC.

## Short answer
- **It can be done end to end on this PC.** A LoRA adapter on large-v3-turbo should fit the 8 GB GPU (inferred; a dry run would confirm it). It merges into a plain checkpoint, converts with whisper.cpp's own script, quantizes to q8_0 and loads in Whisper.net as one more model file.
- **How much it helps depends on how badly the stock model does on your voice, and nobody has measured that for an ordinary accented adult.** Every single-speaker study with a big win starts from atypical speech at 30–128 % WER. The one study with ordinary speakers found per-speaker gains of 0.1–0.5 points, and a single LoRA trained on all speakers together did as well or better.
- **Real use already shows where your errors are.** In plan 09's test on 2026-11-11, Local heard every word but spelled the terms by sound. That is a spelling problem, and the glossary already handles it. A voice fine-tune works on acoustics.
- **Data is the real cost, and the page can collect it as a side effect.** Training needs hours of your takes with corrected text. The page already keeps each take's audio (step 5) and knows which words were spoken and which were corrected.
- **Recommendation: collect the corpus and measure before training anything.** Hold out a test set, measure stock turbo's error rate on your voice, and train only if that number leaves room.

## What "trained to one voice" means
Whisper has no speaker slot to fill.
Fine-tuning moves its weights toward the audio it sees: your voice, microphone, room, accent, and the words you use.
The result is not exclusive to you. Other voices still work, perhaps slightly worse, and each colleague would train their own model.
If "exactly" meant ignoring everyone else in the room, that is target-speaker ASR (for example SQ-Whisper), a different technique this report does not cover.
In .NET terms, LoRA is a small low-rank delta to some weight matrices, trained while the base model stays frozen. Merging bakes the delta into the weights, like applying a patch before you ship one binary.

## Evidence
| Study | Speaker(s) | Model | Their own data | Method | WER before → after |
|---|---|---|---|---|---|
| Huber et al. 2026, dysarthric case study | 1, dysarthria | large-v3 | 1.4 h · 22.5 h · plus 8.8 h of in-app corrections | full fine-tune; LoRA was 15–39 % worse (relative) | 128.4 → 15.8 · 10.7 · 9.7 |
| Condado, Lobo 2026, DIY | 1, speech disability, Portuguese | medium · large-v3 | 3 h 22 min, read | LoRA r=8 on q,v (encoder and decoder) | 49 → 17 · 30 → 12 |
| arXiv 2610.24572, pathological voice | 1, Italian | tiny … medium | about 21 min | LoRA r=8 on q,v | medium 12.2 → 10.4 · small 23.2 → 19.6 |
| arXiv 2610.17019, personalization gains | thousands of ordinary speakers (Common Voice, LibriSpeech, VoxPopuli) | tiny … medium | about 13–17 min each | LoRA r=16 on q,v | Common Voice medium 7.11 → 6.94 · LibriSpeech about 0 |

What these results support:
- **The gain follows the baseline.** In 2610.17019, the hardest 10 % of Common Voice speakers gained about 5 points with medium, and the easiest 20 % gained 0.06. The authors warn that the gains "should not be read as purely individual personalization": a LoRA trained once on all speakers beat the per-speaker adapters.
- **Adapt the encoder and the decoder.** In 2610.24572, LoRA on the decoder alone made medium worse than stock. LoRA on q,v in both halves did best.
- **More data keeps helping, and the first hour helps most** (Huber).
- **Full fine-tuning beats LoRA once the data grows** (Huber), but it does not fit here. My estimate for turbo's 809 M parameters is about 13 GB (16 bytes per parameter for weights, gradients and Adam state) against 8 GB of VRAM.
- **Nothing covers your case.** No study covers Czech, Czech-accented English or code-switching for one speaker. Self-reported Czech fine-tunes land near stock large-v3's 11–12 % WER on Common Voice, so generic Czech data gains little. Whatever there is to gain comes from your voice and your vocabulary.

## Risks
- **Forgetting the other language.** In one study, fine-tuning on a single low-resource language made Whisper forget English after little training. Mixing some English clips back in largely fixed that. In another, plain LoRA on code-switched speech raised German WER by up to 418 % relative. Your corpus already contains both languages, so train with the CZ/EN tag the page forced on each piece and hold out a test set for each language.
- **The glossary prompt could stop working.** A model trained without prompts learns to ignore them. Train with the glossary prompt on about half the samples and mask its tokens out of the loss. One trap: Whisper uses the same token for padding and end-of-transcript, so one end-of-transcript token must stay in the loss.
- **The labels may not match what you said.** A comment's final text can include typed additions and rewrites. Train only on spoken words that were kept or corrected; `client/spoken.js` already tracks which those are.
- **There may be nothing to win.** If stock turbo with the glossary already does well on your voice, training buys little. The benchmark (step 2 below) shows that before any GPU time is spent.
- **Upkeep.** Each personal model is 874 MB. Retrain it from the base model as the corpus grows, and again whenever the base model changes.

## What it would take here
1. **A corpus, in the product, opt-in.** Behind a ⚙ switch that is off by default, keep each dictated piece in `whisper/corpus/` in the tool home, never synced. Each piece is 16 kHz mono 16-bit WAV, about 115 MB per hour, with a JSONL line holding its language, the prompt used, Whisper's own text where there is one, and the final text of its spoken words.
   Recording needs no GPU; it reuses step 5's microphone tap.
   Pieces are cut at pauses and last at most 25 s, so each fits Whisper's 30 s window without forced alignment.
   For Local takes, the tracker already knows which piece wrote which words. For Chrome takes, Local transcribes the pieces later and the result is aligned against the final text with the same longest-common-subsequence diff `spoken.js` uses.
2. **A benchmark, in the product.** The first 30 minutes or so, recorded on different days, become the test set and are never trained on.
   A command such as `edit-md bench` runs each model over it, with and without the glossary prompt, greedy and beam search. It prints WER, CER and the share of glossary terms spelled right, for Czech and English separately.
   This is plan 09 step 8's measurement, done on audio.
3. **Training, in Python, outside the product.** The stack is PyTorch with CUDA, transformers and peft, run natively on Windows (WSL is not installed here). bitsandbytes has supported Windows officially since 0.43 and is needed only if bf16 does not fit.
   Start from the settings of the DIY and pathological-voice papers: LoRA r=8, alpha 16, dropout 0.05 on `q_proj` and `v_proj` in the encoder and the decoder. Use a learning rate between 4e-5 and 1e-4, batch 2 with 8 accumulation steps, about 10 epochs, and keep the checkpoint with the best held-out WER.
   Compute scales with the number of pieces, not their length, because Whisper pads each one to 30 s. Packing short pieces together, up to about 25 s, cuts the compute.
   How long this takes is unmeasured. AWS measured 6–8 h for 12 h of audio × 3 epochs of large-v2 on an 8 GB GPU. Turbo has the same encoder and an eighth of the decoder, so 2 h of takes should take an evening (inferred; a 50-step dry run settles it).
4. **Merge and convert.** Call `merge_and_unload()`, save both the model and the processor, then run whisper.cpp:
   ```
   python whisper.cpp/models/convert-h5-to-ggml.py <merged-dir> <openai/whisper checkout> <out-dir>
   whisper.cpp/build/bin/quantize <out-dir>/ggml-model.bin ggml-large-v3-turbo-<you>-q8_0.bin q8_0
   ```
   The script reads the layer counts and `num_mel_bins` from `config.json`, so turbo's 4 decoder layers and 128 mels need nothing special. It needs `vocab.json` and `added_tokens.json` beside the weights.
   whisper.cpp cannot load a LoRA adapter at runtime, so merge first.
   The script writes no alignment heads; edit-md does not use word timestamps, so nothing is lost.
   Build `quantize` from the whisper.cpp version that Whisper.net 1.9.1 bundles, so the file format matches.
5. **Loading, a small product change.** `LocalDictation` lists a fixed pair of models. Let it also list any other `ggml-*.bin` in `whisper/models/`, so the personal model appears in ⚙'s model picker beside turbo and the benchmark can compare them.

## Cheaper levers, before any training
- Already built: the glossary prompt, the mishearing map, remembered corrections, and ✨ Fix with both transcripts.
- Not tried: beam search. `LocalDictation` uses Whisper.net's default greedy decoding, and 1.9.1 has `WithBeamSearchSamplingStrategy()`. It adds some latency per piece and usually makes fewer errors; the benchmark measures both.
- Not tried: large-v3 with the glossary prompt, measured over the benchmark rather than one take.

## Proposed next step
Move plan 09 step 7 into a plan of its own. Build the corpus and the benchmark first, as a small product change, and treat training as an experiment the benchmark's numbers decide.
Gate to train (proposed; set the number once the baseline is in): stock turbo with the glossary still misses enough on the held-out set to be worth fixing, and the corpus holds at least an hour beyond the test set.
Gate to keep the model: held-out WER falls in both languages, the glossary terms still come out right, and generic Czech and English clips get no worse by more than a point.

## Decisions for you
1. **Collect the corpus?** It is opt-in, local and never synced. Recommended: yes, since it doubles as the benchmark.
2. **Where does the trainer live?** As a script in this public repo for colleagues, or as a personal recipe outside it.
3. **Which base model?** Turbo is recommended: it is the default and the fastest, and its encoder, where accent lives, is the same as large-v3's. The alternative is large-v3.
4. **Which labels?** Strict takes only comments whose spoken words were kept or corrected. Aligned also uses Chrome takes, aligned through Local's transcript; that gives more data with noisier labels.

## Sources
- [Huber, Kernahan, Waibel — Adapting Foundation ASR Models to Dysarthric Speech: A Case Study](https://arxiv.org/html/2606.31722v1)
- [Condado, Lobo — DIY Customized Speech Recognition for a Person with Speech Disabilities](https://arxiv.org/html/2611.11327)
- [ASR Personalization in Pathological Voice: Accuracy, Efficiency, and Duration Effects](https://arxiv.org/html/2610.24572)
- [Understanding Personalization Gains in Whisper ASR](https://arxiv.org/html/2610.17019)
- [MAS-LoRA — accent LoRA experts on the encoder, less forgetting](https://arxiv.org/html/2505.20006v1)
- [Towards Rehearsal-Free Multilingual ASR: a LoRA case study on Whisper (forgetting)](https://arxiv.org/pdf/2408.10680)
- [Whisper forgets English after little low-resource training; English mix-in helps](https://www.arxiv.org/pdf/2506.14190)
- [Adding Robust Code-Switching Capabilities to High Performance Multilingual ASR](https://huggingface.co/papers/2606.21990.md)
- [Swedish Whispers — training with prompts, loss masking](https://arxiv.org/pdf/2505.17538)
- [AWS — fine-tune Whisper with LoRA (8 GB GPU timing)](https://aws.amazon.com/blogs/machine-learning/fine-tune-whisper-models-on-amazon-sagemaker-with-lora)
- [whisper.cpp convert-h5-to-ggml.py](https://raw.githubusercontent.com/ggml-org/whisper.cpp/master/models/convert-h5-to-ggml.py) · [models README](https://raw.githubusercontent.com/ggml-org/whisper.cpp/master/models/README.md) · [issue 2762, turbo from HF](https://github.com/ggml-org/whisper.cpp/issues/2762)
- [bitsandbytes on Windows](https://huggingface.co/docs/transformers/quantization/bitsandbytes)
- [Czech fine-tune model cards: BuzzASR/czech](https://huggingface.co/BuzzASR/czech) · [mikr/whisper-large-v3-czech-cv13](https://huggingface.co/mikr/whisper-large-v3-czech-cv13)
