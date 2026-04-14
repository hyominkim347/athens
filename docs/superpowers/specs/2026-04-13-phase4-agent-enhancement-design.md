# Phase 4: Agent Enhancement Design

**Date:** 2026-04-13
**Status:** Ready for implementation

## Problem

Agents are locked to GPT-4o and have no configurable behavior settings. Team members can't choose Anthropic/Google models or tune agent parameters like max iterations or delegation.

## Changes

### 1. LLM Dropdown — Fix provider prefixes

Current dropdown stores raw model names (`claude-sonnet-4-20250514`), but CrewAI requires provider prefix (`anthropic/claude-sonnet-4-20250514`). Fix the dropdown values.

**Model list:**

| Display | Value (stored in node.data.llm) |
|---------|------|
| GPT-4o | `gpt-4o` |
| GPT-4o Mini | `gpt-4o-mini` |
| GPT-4.1 | `gpt-4.1` |
| GPT-4.1 Mini | `gpt-4.1-mini` |
| GPT-4.1 Nano | `gpt-4.1-nano` |
| o3-mini | `o3-mini` |
| Claude Sonnet 4 | `anthropic/claude-sonnet-4-20250514` |
| Claude Haiku 4.5 | `anthropic/claude-haiku-4-5-20251001` |
| Gemini 2.0 Flash | `gemini/gemini-2.0-flash` |
| Gemini 2.5 Pro | `gemini/gemini-2.5-pro-preview-05-06` |

### 2. Advanced Agent Settings

Add to PropertiesPanel (collapsible "고급 설정" section):

| Field | Type | Default | CrewAI param |
|-------|------|---------|-------------|
| max_iter | number input | 25 | `max_iter` |
| max_rpm | number input | (empty) | `max_rpm` |
| allow_delegation | checkbox | false | `allow_delegation` |
| verbose | checkbox | false | `verbose` |

### 3. FlowConverter — Pass new fields

Read `max_iter`, `max_rpm`, `allow_delegation`, `verbose` from node.data and pass to Agent constructor.

### 4. Config — Add API keys

Add `anthropic_api_key` and `google_api_key` to Settings. CrewAI reads `ANTHROPIC_API_KEY` and `GOOGLE_API_KEY` from env automatically.

### 5. FlowNodeData type

Add: `max_iter?: number`, `max_rpm?: number`, `allow_delegation?: boolean`, `verbose?: boolean`

## NOT in scope

- Temperature (handled by LLM provider, not Agent param)
- Basic/Advanced tab split (just collapsible section for now)
- Memory settings (Phase 8)
