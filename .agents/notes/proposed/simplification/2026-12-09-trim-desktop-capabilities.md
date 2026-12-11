# Agent Note: Retire optional capabilities from Cherry Studio Trim

Status: proposed

English | [中文](2026-12-09-trim-desktop-capabilities.zh.md)

## Problem

The trimmed edition still lists Agent prompt targets and starts services for capabilities removed from navigation. Device pairing, knowledge retrieval, document conversion, and OCR remain available in settings or in the background.

## Proposal

Remove the dedicated UI, service registrations, request routes, model downloads and build dependencies for these capabilities. Place prompts and web search directly under Tools. Keep historical SQLite migrations and stored user files compatible with existing profiles.

## Alternatives considered

Hiding the navigation would retain active background code, callable endpoints and packaging costs.

## Acceptance criteria

- AC1 — Tools lists Prompts and Web Search directly, and prompts can be assigned to chat assistants (verification: renderer).
- AC2 — Removed features have no active request routes, runtime services or bundled model/runtime entries (verification: source and build).
- AC3 — Ordinary chat, MCP, web search and local speech still build and use their existing entry points (verification: build and targeted tests).

## Risks

Chat and the retired tools share attachment intake, profile data and parts of the model gateway. Dedicated call sites must be removed without dropping those shared services or existing data.
