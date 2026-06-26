from collections import defaultdict
from typing import Any

from fastapi import WebSocket


class ConnectionManager:

    def __init__(self):

        self.conversation_connections = defaultdict(set)

        self.workspace_connections = defaultdict(set)

        self.notification_connections = defaultdict(set)

        self._connection_users = {}

    async def connect(
        self,
        websocket: WebSocket,
        room_type: str,
        room_id: str,
        user_id: str,
    ):

        print(
            f"[WS CONNECT] user={user_id} room_type={room_type} room_id={room_id}"
        )

        self._connection_users[websocket] = user_id

        if room_type == "conversation":

            self.conversation_connections[
                room_id
            ].add(websocket)

        elif room_type == "workspace":

            self.workspace_connections[
                room_id
            ].add(websocket)

        elif room_type == "notification":

            self.notification_connections[
                room_id
            ].add(websocket)

            print(
                "Notification connections:",
                len(
                    self.notification_connections[
                        room_id
                    ]
                )
            )

    def disconnect(
        self,
        websocket: WebSocket,
    ):

        self._connection_users.pop(
            websocket,
            None,
        )

        for connections in (
            self.conversation_connections,
            self.workspace_connections,
            self.notification_connections,
        ):

            for room_id, sockets in list(
                connections.items()
            ):

                if websocket in sockets:

                    sockets.remove(
                        websocket
                    )

                    if not sockets:

                        connections.pop(
                            room_id,
                            None,
                        )

                    return

    async def broadcast_conversation(
        self,
        conversation_id: str,
        data: Any,
    ):

        sockets = list(
            self.conversation_connections.get(
                conversation_id,
                [],
            )
        )

        for connection in sockets:

            try:

                await connection.send_json(
                    data
                )

            except Exception:

                self.disconnect(
                    connection
                )

    async def broadcast_workspace(
        self,
        workspace_id: str,
        data: Any,
    ):

        sockets = list(
            self.workspace_connections.get(
                workspace_id,
                [],
            )
        )

        print(
            "WORKSPACE:",
            workspace_id,
            "SOCKETS:",
            len(sockets),
        )

        for connection in sockets:

            try:

                await connection.send_json(
                    data
                )

            except Exception:

                self.disconnect(
                    connection
                )

    async def broadcast_notification(
        self,
        user_id: str,
        data: Any,
    ):

        sockets = list(
            self.notification_connections.get(
                user_id,
                [],
            )
        )

        print(
            "NOTIFICATION:",
            user_id,
            "SOCKETS:",
            len(sockets),
        )

        for connection in sockets:

            try:

                await connection.send_json(
                    data
                )

            except Exception:

                self.disconnect(
                    connection
                )


manager = ConnectionManager()