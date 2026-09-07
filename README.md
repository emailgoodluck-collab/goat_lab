# ShadowTrace Local

ShadowTrace Local is an on-device AI agent built for commodity laptops. It keeps the core workflow of the existing ShadowTrace artifact, but reframes it for the Africa Deep Tech Challenge 2026 as a local-first autonomous agent that turns messy input into structured action without cloud dependence.

## Challenge Track

- `Autonomous AI Agents`

## What It Does

- Accepts notes, links, screenshots, and voice summaries
- Uses a local reasoning loop to structure the input
- Preserves continuity with lightweight session memory
- Groups related items into patterns
- Outputs a clean action brief or report

## Why It Fits

- Runs on laptop-class hardware
- Designed around constrained memory and latency
- Avoids core cloud dependency
- Speaks to African deployment realities
- Suitable for a practical, judge-friendly demo

## Existing Workspace Assets

- Local runtime and session control: `core/aetherium_console.py`
- Local execution config: `core/execution_engine.py`
- Session routing: `core/session_router.py`
- Public server shell: `src/server.ts`
- Demo video generator: `tools/generate_shadowtrace_demo_video.py`
- Submission pack helpers: `capabilities/medo_builder.py`

## Demo Route

The local demo assets are designed to show the workflow clearly and quickly.

- Demo page: `http://127.0.0.1:7071/shadowtrace-demo`
- Status API: `http://127.0.0.1:7071/api/lab/status`

## Submission Assets

- Devpost pack: `ADTC_DEVPOST_PACK.md`
- Report draft: `ADTC_REPORT_DRAFT.md`
- Video script: `ADTC_VIDEO_SCRIPT.md`
- Submission checklist: `ADTC_SUBMISSION_CHECKLIST.md`

## Public Positioning

This project is intended as a practical, Africa-first, laptop-local assistant. It is not presented as a cloud-heavy product or an enterprise workflow.

## Notes

- Keep the public narrative focused on local inference and practical usefulness.
- Avoid claims of perfect accuracy or guaranteed outcomes.
- Treat the challenge submission as a reframe of an existing artifact, not a brand-new invention.

