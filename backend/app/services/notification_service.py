from sqlalchemy.orm import Session
from app.models.notification import Notification
from app.websocket.connection_manager import manager

import asyncio


def list_notifications(
    db: Session,
    user_id: str,
) -> list[Notification]:

    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .all()
    )

    for notification in notifications:

        if notification.metadata_json is None:
            notification.metadata_json = {}

    return notifications


def create_notification(
    db: Session,
    user_id: str,
    type: str,
    title: str,
    message: str | None = None,
    metadata_json: dict | None = None,
) -> Notification:

    notification = Notification(

        user_id=user_id,

        type=type,

        title=title,

        message=message,

        metadata_json=metadata_json or {},
    )

    db.add(notification)

    db.commit()

    db.refresh(notification)

    payload = {

        "id": notification.id,

        "user_id": notification.user_id,

        "type": notification.type,

        "title": notification.title,

        "message": notification.message,

        "metadata_json": notification.metadata_json,

        "is_read": notification.is_read,

        "created_at": notification.created_at.isoformat(),
    }

    try:

        asyncio.create_task(

            manager.broadcast_notification(

                user_id,

                payload,

            )

        )

    except RuntimeError:

        pass

    return notification


def mark_notification_read(
    db: Session,
    notification_id: str,
    user_id: str,
) -> Notification | None:

    notification = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        .first()
    )

    if not notification:

        return None

    notification.is_read = True

    db.commit()

    db.refresh(notification)

    return notification


def mark_all_read(
    db: Session,
    user_id: str,
) -> int:

    updated = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.is_read.is_(False),
        )
        .update(
            {"is_read": True},
            synchronize_session=False,
        )
    )

    db.commit()

    return updated


def delete_notification(
    db: Session,
    notification_id: str,
    user_id: str,
) -> bool:

    deleted = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        .delete(
            synchronize_session=False,
        )
    )

    db.commit()

    return bool(deleted)