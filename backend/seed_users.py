import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_password

from app.models.user import User
from app.models.research_profile import ResearchProfile

from app.services.research_profile_service import (
    rebuild_research_index,
)

DATA_FILE = Path("data/flowdocs_researchers_500_rich.json")


def seed():

    db: Session = SessionLocal()

    imported = 0
    skipped = 0

    try:

        print("Loading dataset...")

        with open(DATA_FILE, "r", encoding="utf-8") as f:
            users = json.load(f)

        print(f"Found {len(users)} users\n")

        for index, item in enumerate(users, start=1):

            # Skip duplicate email
            if (
                db.query(User)
                .filter(User.email == item["email"])
                .first()
            ):
                skipped += 1
                continue

            # Skip duplicate username
            if (
                db.query(User)
                .filter(User.username == item["username"])
                .first()
            ):
                skipped += 1
                continue

            user = User(

                username=item["username"],

                email=item["email"],

                hashed_password=hash_password(
                    item["password"]
                ),

                is_active=True,
            )

            db.add(user)

            db.flush()

            profile = item["profile"]

            research_profile = ResearchProfile(

                user_id=user.id,

                bio=profile["bio"],

                institution=profile["institution"],

                department=profile["department"],

                skills=",".join(profile["skills"]),

                interests=",".join(profile["interests"]),

                github_url=profile.get("github_url"),

                linkedin_url=profile.get("linkedin_url"),

                website_url=profile.get("website_url"),

                visibility=profile.get(
                    "visibility",
                    "public",
                ),
            )

            db.add(research_profile)

            imported += 1

            # Commit every 100 users
            if imported % 100 == 0:

                db.commit()

                print(
                    f"Imported {imported}/{len(users)} users..."
                )

        db.commit()

        print("\n")
        print("=" * 50)
        print("User import completed.")
        print("=" * 50)
        print(f"Imported : {imported}")
        print(f"Skipped  : {skipped}")
        print()

        print("Generating profile embeddings...")

        rebuild_research_index(db)

        print("Research FAISS index built successfully.")

        print()
        print("=" * 50)
        print("DONE")
        print("=" * 50)

    except Exception as e:

        db.rollback()

        print(f"\nERROR: {e}")

        raise

    finally:

        db.close()


if __name__ == "__main__":
    seed()