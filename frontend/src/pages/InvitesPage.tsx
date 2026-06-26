import {
  Check,
  Mail,
  RefreshCw
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "../lib/api";
import { useAppStore } from "../store/app-store";

import { Button } from "../components/ui/button";
import { EmptyState } from "../components/ui/empty-state";

import type { WorkspaceInvitation } from "../types";

export function InvitesPage() {
  const { token } = useAppStore();

  const [invites, setInvites] = useState<
    WorkspaceInvitation[]
  >([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [acceptingId, setAcceptingId] =
    useState<string | null>(null);

  const [error, setError] = useState<
    string | null
  >(null);

  const loadInvites = useCallback(
    async (showRefreshLoader = false) => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        setError(null);

        if (showRefreshLoader) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const data =
          await api.receivedWorkspaceInvitations(
            token
          );

        setInvites(
          Array.isArray(data) ? data : []
        );
      } catch (err) {
        console.error(err);

        setError(
          "Failed to load invitations."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  const acceptInvite = async (
    invite: WorkspaceInvitation
  ) => {
    if (!token) return;

    try {
      setAcceptingId(invite.id);

      if (!invite.token) {
        throw new Error("Invitation token missing");
      }

      await api.acceptInvitation(
        token,
        invite.token
      );

      setInvites((prev) =>
        prev.filter(
          (item) => item.id !== invite.id
        )
      );
    } catch (err) {
      console.error(err);

      setError(
        "Failed to accept invitation."
      );
    } finally {
      setAcceptingId(null);
    }
  };

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  if (loading) {
    return (
      <div className="p-6">
        <div className="mx-auto max-w-4xl space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-line bg-panel"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-4xl">

        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">
              Workspace Invitations
            </h1>

            <p className="mt-1 text-sm text-muted">
              Invitations sent to your account.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={() =>
              loadInvites(true)
            }
            disabled={refreshing}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${
                refreshing
                  ? "animate-spin"
                  : ""
              }`}
            />

            Refresh
          </Button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {!invites.length ? (
          <div className="flex min-h-[50vh] items-center justify-center">
            <EmptyState
              icon={Mail}
              title="No invitations"
              description="You do not have any pending workspace invitations."
            />
          </div>
        ) : (
          <div className="space-y-4">
            {invites.map((invite) => (
              <div
                key={invite.id}
                className="rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-primary/30"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-medium text-foreground">
                      {invite.workspace_name ??
                        "Workspace"}
                    </h2>
                    
                    <p className="text-sm text-muted">
                      Invited by {
                        (invite as any).created_by_username ?? "—"
                      }
                    </p>

                    <p className="mt-1 text-sm text-muted">
                      Role:{" "}
                      <span className="font-medium text-foreground">
                        {invite.role}
                      </span>
                    </p>

                    
                  </div>

                  <Button
                    onClick={() =>
                      acceptInvite(invite)
                    }
                    disabled={
                      acceptingId ===
                      invite.id
                    }
                  >
                    {acceptingId ===
                    invite.id ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Accepting...
                      </>
                    ) : (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Accept
                      </>
                    )}
                  </Button>

                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}