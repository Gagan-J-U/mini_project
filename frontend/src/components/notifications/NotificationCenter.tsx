import { AnimatePresence, motion } from "framer-motion";
import { Bell, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../../lib/api";
import { cn, formatRelativeTime } from "../../lib/utils";

import { useAppStore } from "../../store/app-store";
import { useUiStore } from "../../store/ui-store";

import {
  createWebSocketService
} from "../../lib/websocket";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";

export function NotificationBell() {
  const navigate = useNavigate();

  const token = useAppStore(
    (state) => state.token
  );

  const {
    notificationsOpen,
    setNotificationsOpen,
  } = useUiStore();

  const [notifications, setNotifications] =
    useState<any[]>([]);

  const [loading, setLoading] =
    useState(false);

  const [unread, setUnread] =
    useState(0);

  // ==========================================
  // LOAD UNREAD COUNT
  // ==========================================

  useEffect(() => {

    if (!token)
      return;

    async function loadCount() {

      try {

        const result =
          await api.unreadNotificationCount(
            token!
          );

        setUnread(
          result.count
        );

      } catch (err) {

        console.error(
          err
        );

      }

    }

    void loadCount();

  }, [token]);
  // ==========================================
// REALTIME NOTIFICATIONS
// ==========================================

useEffect(() => {

  if (!token)
    return;

  const protocol =
    window.location.protocol === "https:"
      ? "wss"
      : "ws";

  const host =
    import.meta.env.VITE_API_BASE_URL
      ?.replace(
        /^https?:\/\//,
        ""
      ) || window.location.host;

  const websocketUrl =
    `${protocol}://${host}/ws/notifications?token=${token}`;

  const socket =
    createWebSocketService(
      websocketUrl
    );

  socket
    .connect()
    .then(() => {

      console.log(
        "Notification websocket connected"
      );

      socket.on(
        "message",
        (
          notification: any
        ) => {

          console.log(
            "REALTIME NOTIFICATION:",
            notification
          );

          setNotifications(
            current => {

              const exists =
                current.some(
                  n =>
                    n.id ===
                    notification.id
                );

              if (exists) {
                return current;
              }

              return [
                notification,
                ...current
              ];
            }
          );

          setUnread(
            count =>
              count + 1
          );
        }
      );
    })
    .catch(
      console.error
    );

  return () => {

    socket.disconnect();
  };

}, [token]);
  // ==========================================
  // LOAD NOTIFICATIONS
  // ==========================================

  useEffect(() => {

    if (
      !notificationsOpen ||
      !token
    ) {
      return;
    }

    async function load() {

      try {

        setLoading(true);

        const data =
          await api.notifications(
            token!
          );

        setNotifications(
          Array.isArray(data)
            ? data
            : []
        );

      } catch (err) {

        console.error(
          err
        );

      } finally {

        setLoading(false);
      }
    }

    void load();

  }, [
    notificationsOpen,
    token
  ]);

  // ==========================================
  // MARK READ
  // ==========================================

  async function markRead(
    notification: any
  ) {

    if (!token)
      return;

    try {

      if (
        !notification.is_read
      ) {

        await api.markNotificationRead(
          token,
          notification.id
        );

        setNotifications(
          current =>
            current.map(
              n =>
                n.id ===
                notification.id
                  ? {
                      ...n,
                      is_read: true
                    }
                  : n
            )
        );

        setUnread(
          prev =>
            Math.max(
              0,
              prev - 1
            )
        );
      }

      if (
        notification.type ===
        "workspace_invite"
      ) {

        setNotificationsOpen(
          false
        );

        navigate(
          "/invites"
        );
      }

    } catch (err) {

      console.error(
        err
      );
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        className="relative"
        onClick={() =>
          setNotificationsOpen(
            !notificationsOpen
          )
        }
      >
        <Bell className="h-4 w-4" />

        {unread > 0 && (
          <span
            className="
              absolute
              -right-1
              -top-1
              flex
              min-w-4
              items-center
              justify-center
              rounded-full
              bg-red-500
              px-1
              text-[10px]
              font-semibold
              text-white
            "
          >
            {unread}
          </span>
        )}
      </Button>

      <AnimatePresence>

        {notificationsOpen && (

          <>
            <motion.div
              initial={{
                opacity: 0
              }}
              animate={{
                opacity: 1
              }}
              exit={{
                opacity: 0
              }}
              className="
                fixed
                inset-0
                z-40
                bg-black/30
              "
              onClick={() =>
                setNotificationsOpen(
                  false
                )
              }
            />

            <motion.div
              initial={{
                opacity: 0,
                x: 20
              }}
              animate={{
                opacity: 1,
                x: 0
              }}
              exit={{
                opacity: 0,
                x: 20
              }}
              className="
                fixed
                right-4
                top-4
                bottom-4
                z-50
                w-full
                max-w-md
                overflow-hidden
                rounded-2xl
                border
                border-line
                bg-card
                shadow-xl
              "
            >
              <div
                className="
                  flex
                  items-center
                  justify-between
                  border-b
                  border-line
                  px-4
                  py-3
                "
              >
                <div>

                  <h2
                    className="
                      text-sm
                      font-semibold
                    "
                  >
                    Notifications
                  </h2>

                  <p
                    className="
                      text-xs
                      text-muted
                    "
                  >
                    {unread} unread
                  </p>

                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setNotificationsOpen(
                      false
                    )
                  }
                >
                  <X className="h-4 w-4" />
                </Button>

              </div>

              <div
                className="
                  h-full
                  overflow-y-auto
                  p-2
                "
              >

                {loading && (

                  <div className="space-y-2">

                    <Skeleton className="h-16" />
                    <Skeleton className="h-16" />
                    <Skeleton className="h-16" />

                  </div>
                )}

                {!loading &&
                  notifications.length === 0 && (

                    <div
                      className="
                        py-10
                        text-center
                        text-sm
                        text-muted
                      "
                    >
                      No notifications
                    </div>
                  )}

                {!loading &&
                  notifications.map(
                    (
                      notification
                    ) => (

                      <button
                        key={
                          notification.id
                        }
                        onClick={() =>
                          markRead(
                            notification
                          )
                        }
                        className={cn(
                          "mb-2 w-full rounded-xl border p-3 text-left transition hover:bg-subtle/30",

                          notification.is_read
                            ? "border-line bg-panel"
                            : "border-brand/20 bg-brand/5"
                        )}
                      >

                        <div
                          className="
                            flex
                            items-center
                            justify-between
                            gap-2
                          "
                        >

                          <span
                            className="
                              text-xs
                              font-medium
                              text-brand
                            "
                          >
                            {
                              notification.type
                            }
                          </span>

                          <span
                            className="
                              text-[11px]
                              text-muted
                            "
                          >
                            {
                              formatRelativeTime(
                                notification.created_at
                              )
                            }
                          </span>

                        </div>

                        <p
                          className="
                            mt-2
                            text-sm
                            font-medium
                            text-foreground
                          "
                        >
                          {
                            notification.title
                          }
                        </p>

                        {notification.message && (

                          <p
                            className="
                              mt-1
                              text-xs
                              leading-5
                              text-muted
                            "
                          >
                            {
                              notification.message
                            }
                          </p>
                        )}

                      </button>
                    )
                  )}

              </div>

            </motion.div>

          </>
        )}

      </AnimatePresence>
    </>
  );
}
