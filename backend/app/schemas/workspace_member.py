from pydantic import BaseModel
from pydantic import EmailStr

from datetime import datetime


# ==========================================
# MEMBER RESPONSE
# ==========================================

class WorkspaceMemberResponse(BaseModel):

    user_id: str

    username: str | None = None

    email: str | None = None

    role: str

    class Config:
        from_attributes = True


# ==========================================
# UPDATE MEMBER ROLE
# ==========================================

class UpdateWorkspaceMemberRoleRequest(BaseModel):

    role: str