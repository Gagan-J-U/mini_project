from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class NotificationResponse(BaseModel):
    id: str
    user_id: str
    type: str
    title: str
    message: str | None = None
    metadata_json: dict[str, Any] = Field(default_factory=dict)

    is_read: bool
    created_at: datetime

    class Config:
        orm_mode = True
        allow_population_by_field_name = True
