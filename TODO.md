# TODO - Persist referenced figure metadata in chat messages

- [ ] Update backend `Message` model to include nullable `referenced_figures` column (JSON/text).
- [ ] Add Alembic migration creating `messages.referenced_figures` nullable column.
- [ ] Update `generate_chat_response()` to persist `referenced_figures` on assistant messages.
- [ ] Update `stream_persistent_chat_response()` to persist `referenced_figures` on assistant messages (without changing streaming SSE behavior).
- [ ] Update `list_conversation_messages()` to include parsed `referenced_figures` in API payload.
- [ ] Ensure existing chats (missing column / null) still render by treating missing as empty.
- [ ] Frontend: ensure `Message` type supports `referenced_figures?: FigureReference[]` (likely already present).
- [ ] Frontend: ensure chat history rendering uses `referenced_figures` (likely already handled via `MessageBubble`).
- [ ] Run backend type/lint checks and (if available) a quick manual flow test.

