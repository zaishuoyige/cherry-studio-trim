---
description: Main-as-writer tool approval through ai.tool.respond_approval, approval-requested parts, and persistent MCP decisions
sources:
  - src/main/ai/AiService.ts
  - src/main/ai/streamManager/context/dispatch.ts
  - src/main/data/services/MessageService.ts
  - src/main/ipc/handlers/ai.ts
  - src/renderer/components/chat/messages/tools/hooks/useToolApproval.ts
  - src/renderer/pages/home/hooks/useToolApprovalBridge.ts
  - src/shared/ipc/schemas/ai.ts
---

# Tool Approval

## Approval flow

1. An MCP call requiring approval writes an `approval-requested` part. The
   shared topic stream state becomes `awaiting-approval`.
2. The renderer sends the decision to `ai.tool.respond_approval` with the topic,
   assistant message, and approval ID. The request may include a denial reason.
3. Main applies the decision to the persisted message inside a write transaction.
   This lets multiple cards on the same message be answered without overwriting
   one another's decisions.
4. Once all approvals on the message are settled, Main dispatches
   `continue-conversation` on the existing assistant message. A decision on an
   already-settled approval succeeds without another dispatch.

Main rejects a decision when its topic or message context is missing, or when
the topic has an active stream. The dispatch path also guards against a new
stream starting while Main commits the decision.

## Persistent decisions

For MCP tools, the renderer can update the server's
`disabledAutoApproveTools` list. The MCP settings page reads that same setting,
and later calls follow the updated approval policy.

See [Stream Manager](./stream-manager.md) for the shared stream states.
