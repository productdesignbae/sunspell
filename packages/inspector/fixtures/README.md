# Test clips

Synthetic speech for speech-to-text suites. No real person's voice and no real conversation: the text is Sunspell's own built-in input (`src/inputs.ts`), read by the open-source eSpeak NG synthesiser.

| File | Input id | Length |
|---|---|---|
| `booking-question.wav` | `booking-question` | 6.5 s |
| `order-status.wav` | `order-status` | 6.1 s |

Format: 16-bit mono PCM WAV, 16 kHz. The run file records each clip's SHA-256, so a result always says exactly which audio was sent.

Regenerate:

```bash
espeak-ng -v en-us -s 165 -w raw.wav "<input text>"
ffmpeg -nostdin -i raw.wav -ac 1 -ar 16000 -sample_fmt s16 -map_metadata -1 -fflags +bitexact -flags:a +bitexact booking-question.wav
```

eSpeak's voice is robotic. That is fine for timing, but transcripts of these clips say nothing about accuracy on human speech.
