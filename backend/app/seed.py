"""Deterministic sample data and the reset command (spec 3.9, S1-S5).

Every date is derived from an injectable ``now`` so the sample always looks
current. Dates count from ``now``'s date on this computer (UTC on Render), and
times are stored in UTC. The random stream is fixed, so two runs with the same
clock produce the same rows. Every row is added by the Sample data person.
"""

from __future__ import annotations

import random
import sys
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Engine, select
from sqlalchemy.engine import Connection

from .clock import Clock, local_wall_time, utc_from_local_wall_time, utc_text
from .db import create_sqlite_engine, reset_local_database
from .schema import (
    SAMPLE_DATA_PERSON_ID,
    activities,
    contacts,
    deals,
    organizations,
    people,
    stage_changes,
)
from .settings import local_db_path

SEED = 20261118

# ---------------------------------------------------------------------------
# Reference data
# ---------------------------------------------------------------------------

ORGANIZATIONS: list[tuple[str, str, str | None, str | None]] = [
    ("Northwind Logistics", "Logistics", "northwind.example", "Renewal in Q1."),
    ("Contoso", "Manufacturing", "contoso.example", "Group procurement runs through Seattle."),
    ("Fabrikam", "Manufacturing", "fabrikam.example", None),
    ("Tailspin Toys", "Retail", "tailspintoys.example", "Seasonal peaks in December."),
    ("Fourth Coffee", "Retail", "fourthcoffee.example", "Opening two more stores next year."),
    ("Relecloud", "Technology", "relecloud.example", None),
    ("Adatum", "Technology", "adatum.example", "Security review before any renewal."),
    ("Woodgrove Bank", "Financial Services", "woodgrovebank.example", None),
    ("Alpine Ski House", "Travel", "alpineskihouse.example", "Quiet season from May."),
    ("Blue Yonder Airlines", "Travel", "blueyonder.example", None),
    ("Humongous Insurance", "Financial Services", "humongousinsurance.example", None),
    ("Coho Vineyard", "Retail", "cohovineyard.example", "Direct-to-consumer sales."),
    ("Margie's Travel", "Travel", "margiestravel.example", None),
    ("Litware", "Technology", "litware.example", "Finance team leads the buying decision."),
    ("Lamna Healthcare", "Healthcare", "lamnahealthcare.example", None),
    ("Trey Research", "Healthcare", "treyresearch.example", "Research budget renews in April."),
    ("Proseware", "Retail", "proseware.example", None),
    ("Southridge Video", "Media", "southridgevideo.example", "New studio opens in spring."),
    ("Wide World Importers", "Logistics", "wideworldimporters.example", None),
    ("City Power & Light", "Manufacturing", "citypower.example", None),
]

# name, email local part, job title, organization index (1-based) or None, status
CONTACTS: list[tuple[str, str, str, int | None, str]] = [
    ("Priya Shah", "priya.shah", "Operations Director", 1, "customer"),
    ("Ava Thompson", "ava.thompson", "Procurement Lead", 1, "qualified"),
    ("Theo Martin", "theo.martin", "Finance Manager", 1, "lead"),
    ("Marcus Lee", "marcus.lee", "Buyer", 2, "customer"),
    ("Liam O'Connor", "liam.oconnor", "IT Manager", 2, "qualified"),
    ("Maya Patel", "maya.patel", "Sales Director", 2, "customer"),
    ("Zara Khan", "zara.khan", "Operations Manager", 3, "qualified"),
    ("Ben Carter", "ben.carter", "Warehouse Supervisor", 3, "lead"),
    ("Jonas Weber", "jonas.weber", "Plant Manager", 3, "customer"),
    ("Chloe Dubois", "chloe.dubois", "Store Manager", 4, "lead"),
    ("Hana Sato", "hana.sato", "Merchandiser", 4, "qualified"),
    ("Alice Johnson", "alice.johnson", "Head of Retail", 4, "customer"),
    ("Aya Nakamura", "aya.nakamura", "Founder", 5, "customer"),
    ("Mateo Alvarez", "mateo.alvarez", "Barista Lead", 5, "qualified"),
    ("Karim El-Sayed", "karim.elsayed", "Marketing Manager", 5, "lead"),
    ("Tomás Rivera", "tomas.rivera", "CTO", 6, "customer"),
    ("Leila Haddad", "leila.haddad", "Product Manager", 6, "qualified"),
    ("Ella Fitzgerald", "ella.fitzgerald", "Designer", 6, "lead"),
    ("Grace Okafor", "grace.okafor", "Procurement Director", 7, "customer"),
    ("Sam Bennett", "sam.bennett", "Engineering Manager", 7, "qualified"),
    ("Daniel Cho", "daniel.cho", "CFO", 8, "customer"),
    ("Nina Petrova", "nina.petrova", "Compliance Officer", 8, "lead"),
    ("Ingrid Larsen", "ingrid.larsen", "General Manager", 9, "customer"),
    ("Ethan Brooks", "ethan.brooks", "Ski School Lead", 9, "lead"),
    ("Amara Diallo", "amara.diallo", "Revenue Manager", 10, "customer"),
    ("Fatima Noor", "fatima.noor", "Customer Experience Lead", 10, "qualified"),
    ("Ravi Menon", "ravi.menon", "Claims Director", 11, "customer"),
    ("Oscar Lindqvist", "oscar.lindqvist", "Underwriter", 11, "lead"),
    ("Sofia Rossi", "sofia.rossi", "Owner", 12, "customer"),
    ("Ruby Chen", "ruby.chen", "Events Manager", 12, "qualified"),
    ("Lucas Meyer", "lucas.meyer", "Managing Partner", 13, "customer"),
    ("Adam Kowalski", "adam.kowalski", "Travel Coordinator", 13, "lead"),
    ("Elena Petrova", "elena.petrova", "Finance Director", 14, "customer"),
    ("Isabel Romero", "isabel.romero", "Support Lead", 14, "qualified"),
    ("Omar Haddad", "omar.haddad", "Operations Lead", 15, "customer"),
    ("Yuki Tanaka", "yuki.tanaka", "Clinical Director", 15, "lead"),
    ("Noah Williams", "noah.williams", "Research Director", 16, "customer"),
    ("Clara Novak", "clara.novak", "Lab Manager", 16, "qualified"),
    ("Mei Lin", "mei.lin", "Data Lead", 17, "customer"),
    ("David Osei", "david.osei", "Solutions Architect", 17, "lead"),
    ("Hugo Silva", "hugo.silva", "Studio Manager", 18, "customer"),
    ("Nora Schmidt", "nora.schmidt", "Post Producer", 18, "qualified"),
    ("Isaac Newton", "isaac.newton", "Independent Consultant", None, "customer"),
    ("Sofia Marchetti", "sofia.marchetti", "Freelance Designer", None, "qualified"),
    ("Leon Fischer", "leon.fischer", "Advisor", None, "customer"),
    ("Anika Rao", "anika.rao", "Product Strategist", None, "lead"),
    ("Paul van Dijk", "paul.vandijk", "Consultant", None, "customer"),
    ("Jade Nguyen", "jade.nguyen", "Developer", None, "qualified"),
    ("Freya Hansen", "freya.hansen", "Analyst", None, "lead"),
    ("Victor Reyes", "victor.reyes", "Founder", None, "lead"),
]

# Keys refer to contact names. Deal tuples:
# name, org index, main contact name or None, stage, value cents, close spec
# close spec is ("late", days), ("today",), ("future", days) or ("month", m)
DEALS: list[tuple[str, int, str | None, str, int, tuple[Any, ...]]] = [
    ("Fleet upgrade", 2, None, "new", 4_800_000, ("late", 3)),
    ("Route planning", 3, "Zara Khan", "new", 3_600_000, ("late", 5)),
    ("Warehouse audit", 4, None, "new", 1_800_000, ("late", 12)),
    ("Loyalty programme", 5, "Aya Nakamura", "new", 7_200_000, ("today",)),
    ("Depot signage", 6, "Tomás Rivera", "new", 2_400_000, ("future", 15)),
    ("Supplier portal", 7, "Elena Petrova", "new", 4_200_000, ("future", 168)),
    ("CRM rollout", 8, "Daniel Cho", "qualified", 6_000_000, ("future", 20)),
    ("Field service app", 9, "Ingrid Larsen", "qualified", 4_200_000, ("future", 27)),
    ("Kiosk refresh", 10, "Amara Diallo", "qualified", 2_800_000, ("future", 34)),
    ("Data migration", 19, None, "qualified", 3_000_000, ("late", 30)),
    ("Mobile checkout", 12, "Daniel Cho", "qualified", 2_000_000, ("future", 150)),
    ("Website redesign", 1, "Priya Shah", "proposal", 2_400_000, ("future", 120)),
    ("ERP selection", 13, "Lucas Meyer", "proposal", 6_000_050, ("future", 110)),
    ("Billing integration", 14, "Elena Petrova", "proposal", 0, ("future", 70)),
    ("Support portal", 15, "Omar Haddad", "proposal", 0, ("future", 180)),
    ("Contract renewal", 1, "Theo Martin", "negotiation", 8_000_000, ("future", 36)),
    ("Payroll migration", 16, "Noah Williams", "negotiation", 3_200_000, ("future", 30)),
    ("Analytics suite", 17, "Tomás Rivera", "negotiation", 1_800_000, ("future", 95)),
    ("Asset tracking", 20, None, "negotiation", 1_000_000, ("late", 45)),
    ("Warehouse rollout", 2, "Marcus Lee", "won", 8_000_000, ("month", 0)),
    ("Support renewal", 14, "Elena Petrova", "won", 425_050, ("month", 0)),
    ("ERP phase one", 8, "Daniel Cho", "won", 9_100_000, ("month", 1)),
    ("Fleet maintenance", 1, "Priya Shah", "won", 4_200_000, ("month", 2)),
    ("Portal launch", 9, "Ingrid Larsen", "won", 5_800_000, ("month", 3)),
    ("Compliance review", 11, "Ravi Menon", "won", 3_600_000, ("month", 4)),
    ("Customer app", 12, "Sofia Rossi", "won", 7_250_000, ("month", 5)),
    ("Training programme", 10, "Amara Diallo", "won", 2_400_000, ("month", 6)),
    ("Security upgrade", 7, "Grace Okafor", "won", 5_150_000, ("month", 7)),
    ("Reporting suite", 13, "Lucas Meyer", "won", 12_000_000, ("month", 8)),
    ("Network refresh", 3, "Jonas Weber", "won", 18_000_000, ("month", 9)),
    ("Onboarding package", 4, "Alice Johnson", "won", 4_650_000, ("month", 10)),
    ("Inventory system", 5, "Aya Nakamura", "won", 950_000, ("month", 11)),
    ("Website refresh", 13, "Lucas Meyer", "lost", 3_600_000, ("lost_month", 0)),
    ("Legacy migration", 4, "Hana Sato", "lost", 5_400_000, ("lost_month", 1)),
    ("Hardware upgrade", 6, "Tomás Rivera", "lost", 2_200_000, ("lost_month", 2)),
    ("Mobile app", 2, "Maya Patel", "lost", 6_800_000, ("lost_month", 4)),
    ("BI platform", 8, "Nina Petrova", "lost", 8_500_000, ("lost_month", 6)),
    ("Storefront redesign", 12, "Ruby Chen", "lost", 4_100_000, ("lost_month", 8)),
    ("Telephony migration", 15, "Yuki Tanaka", "lost", 2_700_000, ("lost_month", 10)),
    ("Backup service", 3, "Ben Carter", "lost", 1_200_000, ("lost_month", 11)),
]

DESCRIPTIONS = [
    "Walked through the revised quote with the operations team.",
    "Sent the updated pricing sheet and the support terms.",
    "Confirmed the budget owner and the approval steps.",
    "Call about the renewal and the new seat count.",
    "Shared the implementation timeline for January.",
    "Demoed the finance module to the selection team.",
    "The fleet team wants a phased rollout across three depots.",
    "Agreed to a technical review with their security lead.",
    "Followed up on the outstanding invoice and the purchase order.",
    "Left a voicemail about the contract redlines.",
    "Reviewed the support scope and the response targets.",
    "They asked for two references in the same industry.",
    "Sent the onboarding plan and the first-week checklist.",
    "Checked the delivery dates for the pilot hardware.",
    "Confirmed the training day for the warehouse team.",
    "Discussed the migration window and the rollback plan.",
    "They want a shorter pilot before the full rollout.",
    "Shared the audit findings and the remediation plan.",
    "Introduced their new procurement lead.",
    "Summarised the pilot results and the next steps.",
]

STAGE_DEFAULT = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

STAGE_ORDER = ["new", "qualified", "proposal", "negotiation", "won", "lost"]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _add_months(first_of_month: date, months: int) -> date:
    month_index = first_of_month.month - 1 + months
    year = first_of_month.year + month_index // 12
    month = month_index % 12 + 1
    return first_of_month.replace(year=year, month=month, day=1)


def _month_date(today: date, months_ago: int, day: int = 12) -> date:
    first = today.replace(day=1)
    target = _add_months(first, -months_ago)
    last_day = (_add_months(target, 1) - timedelta(days=1)).day
    return target.replace(day=min(day, last_day))


def _iso(wall_time: datetime) -> str:
    """Seed times are wall-clock times on this computer, stored in UTC."""
    return utc_text(utc_from_local_wall_time(wall_time))


def _date_label(value: date) -> str:
    return value.isoformat()


def _close_date(spec: tuple[Any, ...], today: date) -> date:
    kind = spec[0]
    if kind == "late":
        return today - timedelta(days=spec[1])
    if kind == "today":
        return today
    if kind == "future":
        return today + timedelta(days=spec[1])
    if kind == "month":
        months_ago = int(spec[1])
        if months_ago == 0:
            # Two wins in the current month, never before the 1st.
            offset = min(6, today.day - 1)
            return today - timedelta(days=offset)
        return _month_date(today, months_ago, day=12)
    if kind == "lost_month":
        months_ago = int(spec[1])
        if months_ago == 0:
            offset = min(8, today.day - 1)
            return today - timedelta(days=offset)
        return _month_date(today, months_ago, day=18)
    raise ValueError(f"Unknown close spec: {spec}")


def _timeline_for(stage: str) -> list[str]:
    if stage == "new":
        return []
    if stage == "qualified":
        return ["qualified"]
    if stage == "proposal":
        return ["qualified", "proposal"]
    if stage == "negotiation":
        return ["qualified", "proposal", "negotiation"]
    if stage == "won":
        return ["qualified", "proposal", "won"]
    if stage == "lost":
        return ["qualified", "lost"]
    raise ValueError(stage)


# ---------------------------------------------------------------------------
# Build and insert
# ---------------------------------------------------------------------------


def build_seed(moment: datetime) -> dict[str, list[dict[str, Any]]]:
    """Build every row without touching the database. Deterministic per ``moment``."""
    now = local_wall_time(moment)
    today = now.date()
    deals = _deal_rows(now, today)
    return {
        "organizations": _organization_rows(now),
        "contacts": _contact_rows(now),
        "deals": deals,
        "activities": _activity_rows(now, today),
        "stage_changes": _stage_change_rows(now, deals),
    }


def _organization_rows(now: datetime) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for index, (name, industry, domain, notes) in enumerate(ORGANIZATIONS):
        created = now - timedelta(days=420 - index * 7, hours=3)
        rows.append(
            {
                "name": name,
                "website": f"https://{domain}" if domain else None,
                "industry": industry,
                "notes": notes,
                "created_at": _iso(created),
                "updated_at": _iso(created + timedelta(days=30)),
            }
        )
    return rows


def _contact_rows(now: datetime) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for index, (name, local, job_title, org_index, status) in enumerate(CONTACTS):
        domain = ORGANIZATIONS[org_index - 1][2] if org_index is not None else "example.com"
        created = now - timedelta(days=380 - index * 5, hours=5)
        rows.append(
            {
                "name": name,
                "email": f"{local}@{domain}",
                "phone": f"+1 415 555 {100 + index:04d}",
                "job_title": job_title,
                "organization_id": org_index,
                "status": status,
                "created_at": _iso(created),
                "updated_at": _iso(created + timedelta(days=14)),
            }
        )
    return rows


def _contact_ids() -> dict[str, int]:
    return {name: position + 1 for position, (name, *_) in enumerate(CONTACTS)}


def _deal_rows(now: datetime, today: date) -> list[dict[str, Any]]:
    contact_id = _contact_ids()
    stage_positions: dict[str, int] = {stage: 0 for stage in STAGE_ORDER}
    closed_by_date: dict[str, list[dict[str, Any]]] = {"won": [], "lost": []}
    rows: list[dict[str, Any]] = []

    for name, org_index, main_name, stage, value_cents, spec in DEALS:
        close = _close_date(spec, today)
        if stage in ("won", "lost"):
            closed_by_date[stage].append(
                {
                    "name": name,
                    "org_index": org_index,
                    "main_name": main_name,
                    "stage": stage,
                    "value_cents": value_cents,
                    "close_date": close,
                }
            )
            continue
        stage_positions[stage] += 1
        rows.append(
            {
                "name": name,
                "organization_id": org_index,
                "main_contact_id": contact_id[main_name] if main_name is not None else None,
                "stage": stage,
                "value_cents": value_cents,
                "probability": STAGE_DEFAULT[stage],
                "close_date": _date_label(close),
                "position": stage_positions[stage],
                "created_at": _iso(now - timedelta(days=150, hours=2)),
                "updated_at": _iso(now - timedelta(days=3, hours=1)),
            }
        )

    for stage in ("won", "lost"):
        rows.extend(_closed_deal_rows(stage, closed_by_date[stage], contact_id))

    # Reorder deal rows into a stable, readable order by stage then position.
    rows.sort(key=lambda row: (STAGE_ORDER.index(row["stage"]), row["position"]))
    return rows


def _closed_deal_rows(
    stage: str, entries: list[dict[str, Any]], contact_id: dict[str, int]
) -> list[dict[str, Any]]:
    ordered = sorted(entries, key=lambda entry: entry["close_date"], reverse=True)
    rows: list[dict[str, Any]] = []
    for position, entry in enumerate(ordered, start=1):
        close_dt = datetime.combine(entry["close_date"], time(12, 0))
        rows.append(
            {
                "name": entry["name"],
                "organization_id": entry["org_index"],
                "main_contact_id": (
                    contact_id[entry["main_name"]] if entry["main_name"] is not None else None
                ),
                "stage": stage,
                "value_cents": entry["value_cents"],
                "probability": STAGE_DEFAULT[stage],
                "close_date": _date_label(entry["close_date"]),
                "position": position,
                "created_at": _iso(close_dt - timedelta(days=140)),
                "updated_at": _iso(close_dt),
            }
        )
    return rows


def _stage_change_moments(now: datetime, name: str, row: dict[str, Any]) -> list[datetime]:
    path = _timeline_for(row["stage"])
    if not path:
        return []
    if row["stage"] in ("won", "lost"):
        close_dt = datetime.combine(date.fromisoformat(row["close_date"]), time(15, 30))
        offsets = [60, 2] if len(path) == 2 else [90, 45, 2]
        return [close_dt - timedelta(days=offset) for offset in offsets]

    offsets = {1: [80], 2: [100, 40]}.get(len(path), [120, 70, 20])
    moments = [now - timedelta(days=offset, hours=2) for offset in offsets]
    recent_open = {"Contract renewal": 1, "Analytics suite": 2}
    if name in recent_open:
        moments[-1] = now - timedelta(days=recent_open[name])
    return moments


def _stage_change_rows(now: datetime, deals: list[dict[str, Any]]) -> list[dict[str, Any]]:
    deal_id = {row["name"]: position + 1 for position, row in enumerate(deals)}
    rows: list[dict[str, Any]] = []
    for row in deals:
        path = _timeline_for(row["stage"])
        moments = _stage_change_moments(now, row["name"], row)
        from_stage = "new"
        for to_stage, changed_at in zip(path, moments, strict=True):
            rows.append(
                {
                    "deal_id": deal_id[row["name"]],
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "changed_at": _iso(changed_at),
                }
            )
            from_stage = to_stage
    return rows


def _activity_moment(
    now: datetime, today: date, index: int, spec: tuple[str, int] | None
) -> tuple[datetime, date | None, int]:
    if index < 4:
        moment = max(
            now - timedelta(minutes=20 * (index + 1)),
            datetime.combine(today, time(0, 0)) + timedelta(minutes=index),
        )
        return moment, None, 0

    if spec is None:
        moment = now - timedelta(days=5 + (index * 7) % 55, hours=(index * 3) % 9)
        return moment, None, 0

    kind, value = spec
    if kind == "overdue":
        follow_up_date = today - timedelta(days=value)
        done = 0
    elif kind == "done":
        follow_up_date = today - timedelta(days=value)
        done = 1
    else:
        follow_up_date = today + timedelta(days=value)
        done = 0
    candidate = datetime.combine(
        follow_up_date - timedelta(days=2),
        time(9 + (index % 8), (index * 7) % 60),
    )
    moment = min(candidate, now - timedelta(days=1))
    return moment, follow_up_date, done


def _activity_rows(now: datetime, today: date) -> list[dict[str, Any]]:
    rng = random.Random(SEED)
    types = ["note"] * 30 + ["call"] * 22 + ["email"] * 18
    rng.shuffle(types)

    contact_ids = list(range(1, len(CONTACTS) + 1))
    deal_ids = list(range(1, len(DEALS) + 1))
    parents: list[dict[str, int | None]] = []
    for _ in range(30):
        parents.append({"contact_id": rng.choice(contact_ids), "deal_id": None})
    for _ in range(40):
        parents.append({"contact_id": None, "deal_id": rng.choice(deal_ids)})
    rng.shuffle(parents)

    follow_specs: list[tuple[str, int]] = []
    follow_specs += [("overdue", days) for days in (1, 2, 3, 5, 8, 12, 21)]
    follow_specs += [("upcoming", days) for days in (0, 0, 1, 2, 3, 4, 5, 6, 7)]
    follow_specs += [("day8", 8)]
    follow_specs += [("later", days) for days in (9, 12, 20, 30, 45, 60)]
    follow_specs += [
        ("done", days)
        for days in (
            10,
            14,
            18,
            21,
            25,
            30,
            33,
            38,
            42,
            47,
            52,
            57,
            61,
            66,
            70,
            75,
            80,
            88,
            95,
            105,
        )
    ]
    rng.shuffle(follow_specs)
    follow_indices = set(rng.sample(range(4, 70), len(follow_specs)))
    follow_iter = iter(follow_specs)
    follow_by_index = {index: next(follow_iter) for index in sorted(follow_indices)}

    rows: list[dict[str, Any]] = []
    for index in range(70):
        moment, follow_up_date, done = _activity_moment(
            now, today, index, follow_by_index.get(index)
        )
        occurred = _iso(moment)
        rows.append(
            {
                "type": types[index],
                **parents[index],
                "description": DESCRIPTIONS[index % len(DESCRIPTIONS)],
                "occurred_at": occurred,
                "follow_up_date": (_date_label(follow_up_date) if follow_up_date else None),
                "follow_up_done": done,
                "created_at": occurred,
                "updated_at": occurred,
            }
        )
    return rows


RECORD_TABLES = {
    "organizations": organizations,
    "contacts": contacts,
    "deals": deals,
    "activities": activities,
}


def _ensure_sample_person(connection: Connection) -> None:
    exists = connection.execute(
        select(people.c.id).where(people.c.id == SAMPLE_DATA_PERSON_ID)
    ).first()
    if exists is None:
        connection.execute(people.insert().values(id=SAMPLE_DATA_PERSON_ID, email=None))


def _added_by_sample_data(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    who = {"added_by_id": SAMPLE_DATA_PERSON_ID, "changed_by_id": SAMPLE_DATA_PERSON_ID}
    return [{**row, **who} for row in rows]


def _insert(connection: Connection, rows: dict[str, list[dict[str, Any]]]) -> dict[str, int]:
    _ensure_sample_person(connection)
    counts: dict[str, int] = {}
    for key, table in RECORD_TABLES.items():
        connection.execute(table.insert(), _added_by_sample_data(rows[key]))
        counts[key] = len(rows[key])
    connection.execute(stage_changes.insert(), rows["stage_changes"])
    counts["stage_changes"] = len(rows["stage_changes"])
    return counts


def seed_connection(connection: Connection, now: datetime) -> dict[str, int]:
    """Insert sample data inside the caller's transaction."""
    return _insert(connection, build_seed(now.replace(microsecond=0)))


def seed_database(engine: Engine, now: datetime | None = None) -> dict[str, int]:
    """Insert sample data into an empty, schema-ready database."""
    with engine.begin() as connection:
        return seed_connection(connection, now or Clock().now())


def main() -> None:
    path = local_db_path()
    engine = create_sqlite_engine(path)
    counts = reset_local_database(engine, Clock().now())
    engine.dispose()
    print("Accountable sample data restored:")
    for table in ("organizations", "contacts", "deals", "activities", "stage_changes"):
        print(f"  {table:<14} {counts[table]}")
    print(f"Database: {path}")


if __name__ == "__main__":
    sys.exit(main())
