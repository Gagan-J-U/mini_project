import { MessageSquare, Send } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Avatar } from "../components/ui/avatar";
import { Button } from "../components/ui/button";
import { EmptyState } from "../components/ui/empty-state";
import { Input } from "../components/ui/input";
import { Skeleton } from "../components/ui/skeleton";
import { api } from "../lib/api";
import { formatMessageTime } from "../lib/utils";
import { createWebSocketService } from "../lib/websocket";
import { useAppStore } from "../store/app-store";
import type { WorkspaceChatMessage } from "../types";

export function WorkspaceChatPage() {
  const { token, selectedWorkspaceId } = useAppStore();
  const user = useAppStore((state) => state.user);

  const [messages, setMessages] = useState<WorkspaceChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<any>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  };

  useEffect(() => {
    if (!token || !selectedWorkspaceId) {
      return;
    }

    const protocol =
      window.location.protocol === "https:"
        ? "wss"
        : "ws";

    const host =
      import.meta.env.VITE_API_BASE_URL?.replace(
        /^https?:\/\//,
        "",
      ) || window.location.host;

    const websocketUrl =
      `${protocol}://${host}/ws/workspaces/${selectedWorkspaceId}?token=${token}`;

    const socket =
      createWebSocketService(
        websocketUrl,
      );

    wsRef.current = socket;

    socket
      .connect()
      .then(() => {
        console.log(
          "Workspace websocket connected",
        );

        socket.on(
          "message",
          (message: any) => {
            console.log(
              "WORKSPACE REALTIME:",
              message,
            );

            const realtimeMessage: WorkspaceChatMessage =
              {
                id: message.id,

                channel_id:
                  message.workspace_id,

                author_id:
                  message.sender_id,

                author_name:
                  message.sender_name ||
                  message.sender_username ||
                  "User",

                author_avatar:
                  undefined,

                content:
                  message.content,

                created_at:
                  message.created_at,

                message_status:
                  "delivered",
              };

            setMessages(
              (current) => {
                const exists =
                  current.some(
                    (m) =>
                      m.id ===
                      realtimeMessage.id,
                  );

                if (exists) {
                  return current;
                }

                return [
                  ...current,
                  realtimeMessage,
                ];
              },
            );
          },
        );
      })
      .catch(console.error);

    return () => {
      socket.disconnect();
    };
  }, [
    token,
    selectedWorkspaceId,
  ]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (
      !token ||
      !selectedWorkspaceId
    ) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    setLoading(true);
    setError(null);

    api
      .workspaceChatMessages(
        token,
        selectedWorkspaceId,
      )
      .then((data) => {
        if (!cancelled) {
          setMessages(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load workspace chat",
          );

          setMessages([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    token,
    selectedWorkspaceId,
  ]);

  async function sendMessage(
    event: FormEvent,
  ) {
    event.preventDefault();

    if (!draft.trim()) {
      return;
    }

    const content =
      draft.trim();

    setDraft("");

    wsRef.current?.send(
      content,
    );
  }

  if (!selectedWorkspaceId) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No workspace selected"
        description="Choose a workspace before using the shared workspace chat."
      />
    );
  }

  if (loading) {
    return (
      <div className="flex h-full gap-4 p-4">
        <Skeleton className="h-full w-72" />
        <Skeleton className="h-full flex-1" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl">
          <EmptyState
            icon={MessageSquare}
            title="Workspace chat unavailable"
            description={error}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-card">

        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <MessageSquare className="h-5 w-5" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Workspace Chat
              </h2>

              <p className="text-xs text-muted">
                Real-time collaboration channel
              </p>
            </div>
          </div>

          <span className="text-xs text-muted">
            {messages.length} messages
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted">
                No messages yet.
                Start the conversation.
              </p>
            </div>
          ) : (
            <>
              {messages.map(
                (
                  message,
                  index,
                ) => {
                  const isOwn =
                    message.author_id ===
                    user?.id;

                  const previousMessage =
                    messages[
                      index - 1
                    ];

                  const isGrouped =
                    previousMessage?.author_id ===
                    message.author_id;

                  return (
                    <div
                      key={
                        message.id
                      }
                      className={
                        isGrouped
                          ? "ml-12 mt-1"
                          : "mt-5"
                      }
                    >
                      {!isGrouped ? (
                        <div className="flex gap-3">
                          <Avatar
                            name={
                              isOwn
                                ? "You"
                                : message.author_name
                            }
                          />

                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex items-center gap-2">
                              <span
                                className={
                                  isOwn
                                    ? "text-sm font-semibold text-brand"
                                    : "text-sm font-semibold text-foreground"
                                }
                              >
                                {isOwn
                                  ? "You"
                                  : message.author_name}
                              </span>

                              <span className="text-xs text-muted">
                                {formatMessageTime(
                                  message.created_at,
                                )}
                              </span>
                            </div>

                            <div className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">
                              {
                                message.content
                              }
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">
                          {
                            message.content
                          }
                        </div>
                      )}
                    </div>
                  );
                },
              )}

              <div
                ref={
                  messagesEndRef
                }
              />
            </>
          )}
        </div>

        <form
          onSubmit={
            sendMessage
          }
          className="border-t border-line bg-panel p-4"
        >
          <div className="flex gap-3">
            <Input
              value={draft}
              onChange={(e) =>
                setDraft(
                  e.target.value,
                )
              }
              placeholder="Message workspace..."
              className="flex-1"
            />

            <Button
              type="submit"
              disabled={
                !draft.trim()
              }
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>

      </section>
    </div>
  );
}