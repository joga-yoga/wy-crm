"""Private stdin/stdout bridge to the CRM's FastAPI app on a disposable DB."""

import json
import sys
from unittest.mock import Mock
from sqlalchemy.orm import Session

from tests.conftest import engine
from tests.test_crm_removals import (
    TestClient,
    app,
    auth,
    insert,
    r,
    removal_media,
    make_user,
    partner,
    studio,
    offer,
    session,
    grant,
)


def send(data):
    print("M2:" + json.dumps(data, default=str), flush=True)


assert engine.url.database == "m2_isolated" and engine.url.query["host"] == "/var/run/postgresql"
removal_media.delete_image = Mock(return_value={"result": "ok"})
with Session(engine, expire_on_commit=False) as db:
    assert not db.query(r.User).count()
    staff = insert(
        db, r.CRMUser(email="admin@example.com", full_name="Admin", role=r.CRMUserRole.SUPERADMIN)
    )
    p = partner(db, name="Company", email="company@example.com", business_mode="studio")
    customer = make_user(db, "member@example.com")
    legacy = make_user(db, "legacy-malformed")
    full = partner(db, email="member2@example.com", name="Delete business")
    studio(db, full, name="Full branch")
    teacher = insert(db, r.Instructor(name="Teacher"))
    grant(db, p, teacher)
    a = studio(db, p, name="Alpha")
    b = studio(db, p, name="Beta")
    for s in [a, b]:
        insert(db, r.StudioInstructor(instructor_id=teacher.id, studio_id=s.id))
    free = insert(db, r.Room(name="Free", studio_id=a.id))
    main = insert(db, r.Room(name="Occupied", studio_id=a.id))
    for k in ("retreat", "workshop", "course"):
        offer(db, p, k)
    series = offer(db, a)
    session(db, series, main)
    sibling = offer(db, a)
    sibling.title = "Survivor"
    survivor = session(db, sibling, main)
    place = insert(db, r.Location(title="Venue", partner_id=p.id))
    db.commit()
    assert db.query(r.Partner).count() == 2
    account_id = p.user_id
    customer_id = customer.id
    ids = dict(
        room=free.id,
        studio=a.id,
        second=b.id,
        full=full.user_id,
        legacy=legacy.id,
        partner=p.id,
        membership=teacher.id,
        location=place.id,
        series=series.id,
        teacher=teacher.id,
    )
    previous = auth(full.user_id)
    send(ids)
    with TestClient(
        app, headers=auth(staff.id, type="crm_access"), raise_server_exceptions=False
    ) as client:
        # A concurrent owner transaction holds the grant. Reject confirmation
        # without waiting, then detect the new owner set after that commit.
        from tests.test_crm_removals import preview, confirm

        plan = preview(client, "class", series.id)
        with Session(engine) as concurrent:
            concurrent.query(r.AccessGrant).filter_by(resource_event_id=series.id).with_for_update().one()
            assert confirm(client, plan, 409)["detail"]["code"] == "dependency_conflict"
            second = grant(concurrent, full, series)
            concurrent.commit()
            assert confirm(client, plan, 409)["detail"]["preview"]["blockers"]
            concurrent.delete(second)
            concurrent.commit()
        for line in sys.stdin:
            req = json.loads(line)
            if req.get("done"):
                db.expunge_all()
                assert {u.id for u in db.query(r.User)} == {account_id, customer_id}
                assert db.get(r.User, account_id).business_mode is None
                assert db.query(r.CRMUser).count() == 1
                for m in (
                    r.Partner,
                    r.Studio,
                    r.Instructor,
                    r.Event,
                    r.EventSchedule,
                    r.EventOccurrence,
                    r.Location,
                    r.Room,
                    r.AccessGrant,
                ):
                    assert db.query(m).count() == 0, m.__name__
                assert client.get("/me", headers=previous).status_code == 401
                assert client.get("/me", headers=auth(account_id)).status_code == 200
                send("ok")
                break
            assert req["path"].startswith("/crm/")
            assert req["method"] == "GET" or req["path"] in (
                "/crm/admin/removals/preview",
                "/crm/admin/removals/confirm",
            )
            response = client.request(req["method"], req["path"], json=req.get("body"))
            if response.status_code == 200 and req["path"].endswith("/confirm"):
                db.expire_all()
                target = req["body"]
                if target["scope"] == "class":
                    assert db.query(r.EventOccurrence).one().id == survivor.id
                    assert db.query(r.Room).one().id == main.id
                if target["scope"] == "membership":
                    assert db.query(r.StudioInstructor).one().studio_id == b.id
                if target["scope"] == "studio":
                    assert db.get(r.Instructor, teacher.id)
                    first = target["id"] == str(ids["studio"])
                    mode = "studio" if first else None
                    assert db.get(r.User, account_id).business_mode == mode
                    caps = client.get("/partner/capabilities", headers=auth(account_id)).json()
                    assert caps["business_mode"] == mode and caps["solo_studio_id"] is None
                    assert [row["id"] for row in caps["managed_studios"]] == (
                        [str(ids["second"])] if first else []
                    )
                    if not first:
                        # Exercise the authenticated, read-only duplicate check on setup re-entry.
                        check = client.post(
                            "/studio-setup/duplicates",
                            headers=auth(account_id),
                            json={"name": "New fixture"},
                        )
                        assert check.status_code == 200
                if target["scope"] == "partner":
                    assert db.get(r.User, account_id)
            send({"status": response.status_code, "body": response.text})
