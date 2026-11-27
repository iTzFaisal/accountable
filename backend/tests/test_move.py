"""Move and reorder semantics, renumbering, stamping and promotion (BR3-BR6, BR14)."""

from __future__ import annotations


def pipeline(client):
    return client.get("/api/pipeline").json()


def column(client, stage):
    return next(item for item in pipeline(client)["columns"] if item["stage"] == stage)


def names(client, stage):
    return [deal["name"] for deal in column(client, stage)["deals"]]


def positions(client, stage):
    return [deal["position"] for deal in column(client, stage)["deals"]]


def move(client, deal_id, stage, position):
    return client.patch(f"/api/deals/{deal_id}/move", json={"stage": stage, "position": position})


def test_move_within_a_column_uses_the_index_after_removal(client, factory):
    organization = factory.org()
    ids = {
        name: factory.deal(name, organization_id=organization, position=index)
        for index, name in enumerate(("A", "B", "C", "D"), start=1)
    }

    response = move(client, ids["A"], "new", 2)
    assert response.status_code == 200
    assert response.json()["position"] == 3
    assert names(client, "new") == ["B", "C", "A", "D"]
    assert positions(client, "new") == [1, 2, 3, 4]

    # Top and bottom.
    move(client, ids["D"], "new", 0)
    assert names(client, "new") == ["D", "B", "C", "A"]
    move(client, ids["D"], "new", 99)
    assert names(client, "new") == ["B", "C", "A", "D"]

    # Same position is a no-op in effect but still normalises positions.
    move(client, ids["B"], "new", 0)
    assert names(client, "new") == ["B", "C", "A", "D"]
    assert positions(client, "new") == [1, 2, 3, 4]

    # Reordering writes no stage change.
    for name in ids:
        assert client.get(f"/api/deals/{ids[name]}").json()["timeline"] == []


def test_move_across_columns_renumbers_both(client, factory):
    organization = factory.org()
    factory.deal("A", organization_id=organization, position=1)
    factory.deal("B", organization_id=organization, position=2)
    c = factory.deal("C", organization_id=organization, position=3)
    factory.deal("Q1", organization_id=organization, stage="qualified", position=1)
    factory.deal("Q2", organization_id=organization, stage="qualified", position=2)

    response = move(client, c, "qualified", 1)
    assert response.status_code == 200
    assert response.json()["stage"] == "qualified"
    assert response.json()["probability"] == 25
    assert response.json()["position"] == 2
    assert response.json()["close_date"] == "2026-12-01"
    assert names(client, "new") == ["A", "B"]
    assert positions(client, "new") == [1, 2]
    assert names(client, "qualified") == ["Q1", "C", "Q2"]
    assert positions(client, "qualified") == [1, 2, 3]

    changes = client.get(f"/api/deals/{c}").json()["timeline"]
    assert len(changes) == 1
    assert changes[0]["title"] == "Moved from New to Qualified"

    # One more move writes exactly one more row.
    move(client, c, "proposal", 0)
    changes = client.get(f"/api/deals/{c}").json()["timeline"]
    assert len(changes) == 2


def test_move_clamps_beyond_the_target_length(client, factory):
    organization = factory.org()
    deal = factory.deal("Only", organization_id=organization)
    factory.deal("Target", organization_id=organization, stage="proposal", position=1)
    move(client, deal, "proposal", 100)
    assert names(client, "proposal") == ["Target", "Only"]
    assert positions(client, "proposal") == [1, 2]


def test_move_into_won_stamps_today_and_promotes(client, factory, fixed_today):
    organization = factory.org()
    contact = factory.contact("Promoted", organization_id=organization, status="qualified")
    deal = factory.deal(
        "Winner",
        organization_id=organization,
        main_contact_id=contact,
        close_date="2027-03-01",
    )
    won_existing = factory.deal(
        "Old win",
        organization_id=organization,
        stage="won",
        close_date="2026-01-10",
        position=1,
    )

    response = move(client, deal, "won", 0)
    body = response.json()
    assert body["close_date"] == fixed_today.isoformat()
    assert body["probability"] == 100
    assert body["position"] == 1
    assert body["promoted_contact"] == {"id": contact, "name": "Promoted"}
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"

    # The existing card keeps its seeded date and moves to position 2.
    old = client.get(f"/api/deals/{won_existing}").json()
    assert old["close_date"] == "2026-01-10"
    assert old["position"] == 2

    # Reordering inside Won does not restamp the date or re-promote.
    client.patch(f"/api/contacts/{contact}", json={"status": "lead"})
    reorder = move(client, won_existing, "won", 0).json()
    assert reorder["close_date"] == "2026-01-10"
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "lead"
    assert names(client, "won") == ["Old win", "Winner"]


def test_reorder_inside_won_keeps_manual_probability(client, factory, fixed_today):
    organization = factory.org()
    deal = factory.deal(
        "Manual",
        organization_id=organization,
        stage="won",
        probability=80,
        close_date="2026-06-01",
        position=1,
    )
    factory.deal(
        "Other",
        organization_id=organization,
        stage="won",
        close_date="2026-05-01",
        position=2,
    )
    move(client, deal, "won", 1)
    refreshed = client.get(f"/api/deals/{deal}").json()
    assert refreshed["probability"] == 80
    assert refreshed["close_date"] == "2026-06-01"


def test_move_between_closed_stages_stamps_and_leaves_date_on_exit(client, factory, fixed_today):
    organization = factory.org()
    won = factory.deal(
        "A win",
        organization_id=organization,
        stage="won",
        close_date="2026-01-10",
    )
    lost = factory.deal(
        "A loss",
        organization_id=organization,
        stage="lost",
        close_date="2026-02-10",
    )
    lost_to_won = move(client, lost, "won", 0).json()
    assert lost_to_won["close_date"] == fixed_today.isoformat()
    assert lost_to_won["probability"] == 100

    won_to_lost = move(client, won, "lost", 0).json()
    assert won_to_lost["close_date"] == fixed_today.isoformat()
    assert won_to_lost["probability"] == 0

    reopened = move(client, won, "negotiation", 0).json()
    assert reopened["close_date"] == fixed_today.isoformat()
    assert reopened["probability"] == 75


def test_move_updates_board_totals_immediately(client, factory):
    organization = factory.org()
    deal = factory.deal(
        "Mover", organization_id=organization, value_cents=1_000_000, probability=10
    )
    factory.deal(
        "Stayer",
        organization_id=organization,
        stage="proposal",
        value_cents=2_000_000,
        probability=50,
    )
    before = pipeline(client)["totals"]
    assert before["open_deals"] == 2
    assert before["open_value_cents"] == 3_000_000
    assert before["open_expected_cents"] == 1_100_000

    move(client, deal, "won", 0)
    after = pipeline(client)["totals"]
    assert after["open_deals"] == 1
    assert after["open_value_cents"] == 2_000_000
    assert after["open_expected_cents"] == 1_000_000
    won_column = column(client, "won")
    assert won_column["deal_count"] == 1
    assert won_column["value_cents"] == 1_000_000


def test_keyboard_style_moves_work_without_a_pointer(client, factory):
    organization = factory.org()
    factory.deal("First", organization_id=organization, position=1)
    second = factory.deal("Second", organization_id=organization, position=2)

    assert move(client, second, "new", 0).status_code == 200
    assert names(client, "new") == ["Second", "First"]
    assert move(client, second, "qualified", 0).status_code == 200
    assert names(client, "qualified") == ["Second"]
    assert names(client, "new") == ["First"]


class RecordingPostgresConnection:
    """Enough of a connection to see what ``board_lock`` would run on Postgres."""

    class dialect:  # noqa: N801 - mirrors Connection.dialect
        name = "postgresql"

    def __init__(self) -> None:
        self.statements: list[str] = []

    def execute(self, statement) -> None:
        from sqlalchemy.dialects import postgresql

        self.statements.append(str(statement.compile(dialect=postgresql.dialect())))


def test_board_changes_take_the_postgres_advisory_lock():
    from typing import cast

    from app.sql import board_lock
    from sqlalchemy.engine import Connection

    connection = RecordingPostgresConnection()
    board_lock(cast(Connection, connection))
    assert len(connection.statements) == 1
    assert "pg_advisory_xact_lock" in connection.statements[0]


def test_sqlite_needs_no_board_lock(engine):
    from app.sql import board_lock

    with engine.connect() as connection:
        board_lock(connection)  # SQLite serialises writers already; nothing to run
