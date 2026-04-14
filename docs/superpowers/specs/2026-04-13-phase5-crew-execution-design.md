# Phase 5: Crew Execution Enhancement Design

**Date:** 2026-04-13

## Changes

### 1. Process Type (Sequential/Hierarchical)

**Backend:** `FlowConverter.to_crew()` reads `process_type` from crew data instead of hardcoding `Process.sequential`. For hierarchical, pass `manager_llm`.

**Frontend:** TopBar or crew settings dropdown to choose process type. When hierarchical, show manager LLM selector.

### 2. Input Variables

Task descriptions can contain `{variable}` placeholders. Before execution, detect these and show an input dialog.

**Frontend:** Parse all task descriptions for `{...}` patterns → show modal with input fields → send inputs with execute message.

**Backend:** Pass `inputs` dict to `crew.kickoff(inputs=inputs)`.

### 3. Task Context (dependencies)

Tasks can reference other tasks' output. In PropertiesPanel for Task nodes, add "Context from" multi-select listing other task nodes.

**Backend:** FlowConverter reads `context` from task node data, resolves to Task objects.
