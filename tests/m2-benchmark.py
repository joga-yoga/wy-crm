"""Opt-in disposable PostgreSQL benchmark. Never run on a shared database."""

import resource
import time
from unittest.mock import patch, Mock
from datetime import timedelta
from sqlalchemy import event
from sqlalchemy.orm import Session
from tests.test_crm_removals import (
    r,
    make_user,
    partner,
    studio,
    offer,
    insert,
    session,
    grant,
    now,
    removal_media,
)
from tests.conftest import engine

if engine.url.database != "m2_isolated" or engine.url.query.get("host") != "/var/run/postgresql":
    raise RuntimeError("Requires the disposable m2-postgres.sh database")
db = Session(engine, expire_on_commit=False)
if db.query(r.User).count() or db.query(r.CRMUser).count():
    raise RuntimeError("Refusing non-empty fixture database")
staff = insert(
    db, r.CRMUser(email="bench@example.com", full_name="Admin", role=r.CRMUserRole.SUPERADMIN)
)
sid = staff.id
other = partner(db)
other_uid = other.user_id
external = studio(db, other)
shared = offer(db, external, image_ids=["shared"])
db.commit()
stats = {}


def tick():
    return time.perf_counter() * 1000


@event.listens_for(engine, "before_cursor_execute")
def count(conn, cursor, statement, parameters, context, many):
    if stats.get("phase"):
        stats[stats["phase"]] += 1
        stats["params"] = max(stats["params"], len(parameters) if parameters else 0)


@event.listens_for(db, "after_commit")
def committed(session):
    if stats.get("phase") == "tx":
        stats["commits"] += 1
        stats["txms"] = tick() - stats["start"]
        stats["phase"] = "media"


def measure(label, sites, n, dates, images):
    p = partner(db) if sites else make_user(db)
    target = r.Target(id=p.id, scope="partner" if sites else "account")
    if sites:
        grant(db, p, shared)
        grant(db, p, external, "manager")
    for j in range(sites):
        a = studio(db, p)
        room = insert(db, r.Room(studio_id=a.id, name="Main"))
        teacher = insert(db, r.Instructor(name="Synthetic"))
        grant(db, a, teacher)
        for i in range(n):
            photos = ["shared"] + [f"fixture/{j}-{i}-{k}-asset" for k in range(images)]
            e = offer(db, a, image_ids=photos)
            insert(db, r.EventInstructor(event_id=e.id, instructor_id=teacher.id))
            first = session(db, e, room)
            if dates > 1:
                db.execute(
                    r.EventOccurrence.__table__.insert(),
                    [
                        dict(
                            event_id=e.id,
                            schedule_id=first.schedule_id,
                            room_id=room.id,
                            start_time=now + timedelta(days=k),
                            end_time=now + timedelta(days=k, hours=1),
                        )
                        for k in range(2, dates + 1)
                    ],
                )
    db.commit()
    db.expunge_all()
    stats.update(phase="preview", preview=0, tx=0, media=0, params=0, commits=0)
    begin = tick()
    p = r.Plan(db, target, sid, False).plan()
    stats["previewms"] = tick() - begin
    assert not p.blockers and p.media_count == sites * n * images
    db.rollback()
    body = r.Confirmation(**target.model_dump(), revision=p.revision)
    stats.update(phase="tx", start=tick())
    result = r.confirm(db, body, sid)
    end = tick()
    stats["phase"] = None
    assert stats["commits"] == 1 and not result.cleanup_failed
    assert db.get(r.Event, shared.id)
    db.rollback()
    print(
        "RESULT",
        label,
        *(
            round(x, 1)
            for x in (
                stats["previewms"],
                end - stats["start"],
                stats["txms"],
                end - stats["start"] - stats["txms"],
                stats["preview"],
                stats["tx"],
                stats["media"],
                stats["params"],
                resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024,
            )
        ),
        flush=True,
    )


with patch.object(removal_media, "delete_image", Mock(return_value={"result": "ok"})):
    for _ in range(3):
        measure("solo-user", 0, 0, 0, 0)
        measure("small", 1, 2, 5, 1)
    db.execute(
        r.Event.__table__.insert(),
        [
            dict(title="Survivor", details_type="workshop", image_ids=[f"fixture/outside/{i}"])
            for i in range(3000)
        ],
    )
    db.execute(
        r.Notification.__table__.insert(),
        [
            dict(
                type="access_granted",
                recipient_user_id=other_uid,
                payload={"resource_id": str(external.id), "resource_kind": "studio"},
                status="sent",
            )
            for i in range(20000)
        ],
    )
    db.commit()
    for _ in range(3):
        measure("surrounded", 1, 2, 5, 1)
        measure("medium", 3, 6, 30, 1)
        measure("large", 5, 16, 150, 1)
