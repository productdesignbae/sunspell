# What results mean for you

Rules of thumb for live conversations. These are **design targets from common industry practice, not Sunspell measurements.**

| If you see | It usually means | Try |
|---|---|---|
| Full turn median under about 800 ms | Conversation can feel natural, before end-of-turn and the phone network are added | Check P95 next |
| P95 above about 1.5 s | Callers will start talking over the agent on bad moments | Pick the stage with the widest spread; consider a closer region |
| One stage is most of the waterfall | That stage is your turn budget | Swap only that stage and re-run |
| First request much slower than the rest | Cold start | Keep a warm connection or send keep-alive requests |
| Fast first byte, slow first audible sound | The voice starts with silence | Compare `ttfa_audible_ms`, not `ttfb_ms` |
| Errors or timeouts | Rate limits, overload or wrong settings | Read the first error message in the suite card |

## Remember what is not included
Sunspell numbers start when the caller's finished words are sent. A real call also waits for end-of-turn detection (often several hundred milliseconds), the caller's own network and the phone's playback buffer. **What a caller feels is longer than any number here.**

## Before you decide
Re-run from your users' region, at more than one time of day, with at least 50 runs per suite.
