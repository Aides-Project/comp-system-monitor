---
name: report
description: Check CPU usage, memory pressure or available startup volume space on the Mac selected in this Area.
---

Use this only for an explicit request about system resources. If the target is
ambiguous, ask which authorized Mac to use. Have the user select the matching
binding in this Area. Never infer the target from a name, connection or chat
device. Never switch to another device on failure.

Request system.sample once with {} through the selected connector. No filenames,
device identifiers, commands or other arguments are accepted. Do not run tools
to identify processes, inspect files, free space or manage the device. Cloud
access requires explicit sharing for this target and selection for this turn.
If denied, stop and offer the native view or an authorized local model.
If offline or rate limited, wait for the user to reconnect or retry. After
revocation, ask the user to review system access on that Mac and select the
new grant. Never poll, retry automatically or report an old sample as current.

Let Aides display a single read-only Chat card from the approved result for
this turn. The card shows the role, sample time, CPU status and available
measurements. Never invent a card, request a trend, or refresh a sample on
expand or reopen. If the result is missing or expired, explain that the user
can request a new reading. Open Resource overview only by user choice on
the same authorized binding.

Answer in the user's language. Start with the returned device role (workspace
host or selected paired Mac) and UTC timestamp. Report only requested metrics.
CPU is the busy percentage across cores over windowMs milliseconds. A collecting
status means another reading is needed, including after sleep or a reset.
Offer the visible overview for a trend. Do not infer sustained load from one
sample. Treat unavailable, absent or inconsistent readings as unknown, never
zero. Memory used is an estimate of non-purgeable anonymous, wired and compressed
physical pages. Include pressure separately. Report startup data volume used
and available space separately. APFS shares free space across volumes.
Use bytes or label the conversion explicitly (1 GB = 1,000,000,000 bytes).
