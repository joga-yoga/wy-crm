"""Private stdin/stdout bridge to the CRM's FastAPI app on a disposable DB."""

import json
import sys
from unittest.mock import Mock
from sqlalchemy import event, select
from sqlalchemy.orm import Session

from app.db.session import Base, SessionLocal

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


from app.notifications.worker import Worker
from app.services.notifications import queue_access_granted
from tests.test_notification_worker import RecordingTransport


def snapshot():
    with engine.connect() as conn:
        return {
            (table.name, tuple(row[c] for c in table.primary_key)): {
                c.name: row[c] for c in table.columns if c.onupdate is None
            }
            for table in Base.metadata.sorted_tables
            for row in conn.execute(select(table)).mappings()
        }


original_apply = r.Plan.apply
receipts = []


def audit(plan):
    expected = snapshot()
    for group in (plan.remove, plan.detach):
        for model, records in group.items():
            for key, row in records.items():
                target = (model.__tablename__, key)
                if row in plan.updates:
                    expected[target].update(plan.updates[row])
                else:
                    del expected[target]

    original_apply(plan)
    if plan.target.id == ids["partner"]:
        # While all changes are uncommitted, a separate reader sees the complete
        # branch. A duplicate confirm cannot proceed and SKIP LOCKED skips its notice.
        with Session(engine) as reader:
            assert reader.get(r.Partner, ids["partner"])
            assert reader.get(r.Notification, pending_id)
        with TestClient(app, headers=auth(staff.id, type="crm_access")) as competitor:
            assert (
                confirm(competitor, pending_request, 409)["detail"]["code"] == "dependency_conflict"
            )
        assert not worker.claim()
    event.listen(plan.db, "after_commit", lambda _: receipts.append(expected), once=True)


def send(data):
    print("M2:" + json.dumps(data, default=str), flush=True)


assert engine.url.database == "m2_isolated" and engine.url.query["host"] == "/var/run/postgresql"
removal_media.delete_image = Mock(side_effect=TimeoutError())
with Session(engine, expire_on_commit=False) as db:
    assert not db.query(r.User).count()
    staff = insert(
        db, r.CRMUser(email="admin@example.com", full_name="Admin", role=r.CRMUserRole.SUPERADMIN)
    )
    p = partner(db, name="Company", email="company@example.com", business_mode="studio")
    customer = make_user(db, "member@example.com")
    legacy = make_user(db, "legacy-malformed")
    legacy.image_id = "synthetic/lost-response"
    full = partner(db, email="member2@example.com", name="Delete business")
    third_party = studio(db, full, name="Full branch")
    grant(db, p, third_party, "staff")
    pending = queue_access_granted(
        db,
        recipient_user_id=p.user_id,
        resource_kind="studio",
        resource_id=third_party.id,
        resource_name="Full branch",
        role_label="staff",
    )
    worker = Worker(session_factory=SessionLocal, transports={"email": RecordingTransport()})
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
    pending_id = pending.id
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
            concurrent.query(r.AccessGrant).filter_by(
                resource_event_id=series.id
            ).with_for_update().one()
            assert confirm(client, plan, 409)["detail"]["code"] == "dependency_conflict"
            second = grant(concurrent, full, series)
            concurrent.commit()
            assert confirm(client, plan, 409)["detail"]["preview"]["blockers"]
            concurrent.delete(second)
            concurrent.commit()
        r.Plan.apply = audit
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
                removal_media.delete_image.assert_called_once_with("synthetic/lost-response")
                send("ok")
                break
            assert req["path"].startswith("/crm/")
            assert req["method"] == "GET" or req["path"] in (
                "/crm/admin/removals/preview",
                "/crm/admin/removals/confirm",
            )
            pending_request = dict(
                target={k: v for k, v in (req.get("body") or {}).items() if k != "revision"},
                revision=(req.get("body") or {}).get("revision"),
            )
            before = snapshot() if req["method"] == "POST" else None
            response = client.request(req["method"], req["path"], json=req.get("body"))
            if req["path"].endswith("/preview"):
                assert snapshot() == before and not receipts
            if response.status_code == 200 and req["path"].endswith("/confirm"):
                assert len(receipts) == 1
                expected, actual = receipts.pop(), snapshot()
                assert actual.keys() == expected.keys(), "Unexpected cascade or surviving record"
                for key in actual:
                    assert actual[key] == expected[key], (key[0], "unexpected column change")
                db.expire_all()
                target = req["body"]
                if target["id"] == str(ids["legacy"]):
                    assert response.json()["cleanup_failed"] == 1
                    assert "synthetic/lost-response" not in response.text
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
                    assert not worker.claim()
                    assert not db.get(r.Notification, pending_id)
                    assert db.get(r.Studio, third_party.id)
                    assert db.get(r.User, account_id)
            send({"status": response.status_code, "body": response.text})
