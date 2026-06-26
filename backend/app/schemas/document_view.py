from pydantic import BaseModel
from datetime import datetime


class DocumentViewMetadata(BaseModel):
    id: str
    filename: str
    mime_type: str | None
    file_size: int | None
    uploaded_at: datetime
    processing_status: str | None = None

    class Config:
        from_attributes = True

