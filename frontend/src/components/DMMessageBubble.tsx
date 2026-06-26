import { Check, CheckCheck } from "lucide-react";
import { cn, formatMessageTime } from "../lib/utils";
import type { DirectMessage } from "../types";
import { Avatar } from "./ui/avatar";

interface DMMessageBubbleProps {
  message: DirectMessage;
  isOwn: boolean;
  showAvatar?: boolean;
  showSenderName?: boolean;
  showTime?: boolean;
}

export function DMMessageBubble({
  message,
  isOwn,
  showAvatar = true,
  showSenderName = false,
  showTime = true,
}: DMMessageBubbleProps) {
  return (
    <div
      className={cn(
        "mb-3 flex w-full",
        isOwn ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "flex max-w-[72%] gap-3",
          isOwn ? "flex-row-reverse" : "flex-row",
        )}
      >
        {!isOwn && showAvatar && (
          <Avatar
            name={message.sender_name || "User"}
            size="sm"
          />
        )}


        <div
          className={cn(
            "flex flex-col",
            isOwn ? "items-end" : "items-start",
          )}
        >
          {showSenderName && !isOwn && (
            <span className="mb-1 text-xs font-medium text-muted">
              {message.sender_name || "User"}
            </span>
          )}

          <div
            className={cn(
              "rounded-2xl px-4 py-2.5 shadow-sm",
              "break-words whitespace-pre-wrap",
              isOwn
                ? [
                    "bg-primary text-primary-foreground",
                    "rounded-br-md",
                  ]
                : [
                    "bg-panel border border-line",
                    "text-foreground",
                    "rounded-bl-md",
                  ],
            )}
          >
            <p className="text-sm leading-relaxed">
              {message.content}
            </p>
          </div>

          {(showTime || isOwn) && (
            <div
              className={cn(
                "mt-1 flex items-center gap-1.5 px-1",
                isOwn ? "flex-row" : "flex-row",
              )}
            >
              {showTime && (
                <span className="text-[11px] text-muted">
                  {formatMessageTime(
                    message.created_at,
                  )}
                </span>
              )}

              {isOwn && message.message_status && (
                <>
                  {message.message_status ===
                    "sending" && (
                    <span className="text-[11px] text-muted">
                      ●
                    </span>
                  )}

                  {message.message_status ===
                    "sent" && (
                    <Check className="h-3.5 w-3.5 text-muted" />
                  )}

                  {message.message_status ===
                    "delivered" && (
                    <CheckCheck className="h-3.5 w-3.5 text-muted" />
                  )}

                  {message.message_status ===
                    "read" && (
                    <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}