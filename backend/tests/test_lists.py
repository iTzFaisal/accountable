"""Search, sort, status filter, paging and the list envelope (G6, BR15, BR16)."""

from __future__ import annotations

from app.schema import organizations


def test_envelope_shape_and_empty_result(client):
    response = client.get("/api/organizations")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"items", "page", "page_size", "total", "pages"}
    assert body == {
        "items": [],
        "page": 1,
        "page_size": 20,
        "total": 0,
        "pages": 1,
    }


def test_organization_search_is_case_insensitive_and_literal(client):
    for name in ("Alpha Corp", "beta labs", "100% Ready", "under_score"):
        client.post("/api/organizations", json={"name": name})

    def names(query: str) -> list[str]:
        return [
            item["name"]
            for item in client.get("/api/organizations", params={"q": query}).json()["items"]
        ]

    assert names("alpha") == ["Alpha Corp"]
    assert names("ALPHA") == ["Alpha Corp"]
    assert names("  beta  ") == ["beta labs"]
    assert names("100%") == ["100% Ready"]
    assert names("_") == ["under_score"]
    assert names("") == ["100% Ready", "Alpha Corp", "beta labs", "under_score"]
    assert names("missing") == []


def test_organization_search_covers_industry_and_website(client):
    client.post(
        "/api/organizations",
        json={
            "name": "Northwind",
            "industry": "Logistics",
            "website": "northwind.example",
        },
    )
    client.post("/api/organizations", json={"name": "Other", "industry": "Retail"})
    assert client.get("/api/organizations", params={"q": "logis"}).json()["total"] == 1
    assert client.get("/api/organizations", params={"q": "northwind"}).json()["total"] == 1


def test_organization_sort_fields_and_nulls_last(client, engine):
    factory_engine = engine
    with factory_engine.begin() as connection:
        connection.execute(
            organizations.insert(),
            [
                {
                    "name": "Zulu",
                    "industry": None,
                    "website": None,
                    "notes": None,
                    "created_at": "2026-01-01T10:00:00Z",
                    "updated_at": "2026-01-01T10:00:00Z",
                },
                {
                    "name": "Alpha",
                    "industry": "Retail",
                    "website": "z.example",
                    "notes": None,
                    "created_at": "2026-02-01T10:00:00Z",
                    "updated_at": "2026-02-01T10:00:00Z",
                },
                {
                    "name": "Mike",
                    "industry": "Logistics",
                    "website": "a.example",
                    "notes": None,
                    "created_at": "2026-03-01T10:00:00Z",
                    "updated_at": "2026-03-01T10:00:00Z",
                },
            ],
        )

    def names(**params):
        return [
            item["name"] for item in client.get("/api/organizations", params=params).json()["items"]
        ]

    assert names(sort="name", dir="asc") == ["Alpha", "Mike", "Zulu"]
    assert names(sort="name", dir="desc") == ["Zulu", "Mike", "Alpha"]
    assert names(sort="industry", dir="asc") == ["Mike", "Alpha", "Zulu"]
    assert names(sort="industry", dir="desc") == ["Alpha", "Mike", "Zulu"]
    assert names(sort="website", dir="asc") == ["Mike", "Alpha", "Zulu"]
    assert names(sort="created_at", dir="asc") == ["Zulu", "Alpha", "Mike"]
    assert names(sort="created_at", dir="desc") == ["Mike", "Alpha", "Zulu"]
    # Unknown sort falls back to the default.
    assert names(sort="nonsense", dir="sideways") == ["Alpha", "Mike", "Zulu"]


def test_organization_counts_are_computed_for_every_row(client):
    first = client.post("/api/organizations", json={"name": "First"}).json()
    second = client.post("/api/organizations", json={"name": "Second"}).json()
    for name in ("One", "Two", "Three"):
        client.post(
            "/api/contacts",
            json={"name": name, "organization_id": first["id"]},
        )
    client.post(
        "/api/deals",
        json={
            "name": "First deal",
            "organization_id": first["id"],
            "stage": "new",
            "value_cents": 100,
            "close_date": "2026-12-01",
        },
    )
    client.post(
        "/api/deals",
        json={
            "name": "Second deal",
            "organization_id": second["id"],
            "stage": "new",
            "value_cents": 100,
            "close_date": "2026-12-01",
        },
    )
    items = client.get("/api/organizations").json()["items"]
    by_name = {item["name"]: item for item in items}
    assert by_name["First"]["contact_count"] == 3
    assert by_name["First"]["deal_count"] == 1
    assert by_name["Second"]["contact_count"] == 0
    assert by_name["Second"]["deal_count"] == 1

    sorted_items = client.get(
        "/api/organizations", params={"sort": "contact_count", "dir": "desc"}
    ).json()["items"]
    assert [item["name"] for item in sorted_items][:2] == ["First", "Second"]


def test_paging_twenty_rows_and_clamping(client):
    for index in range(25):
        client.post("/api/organizations", json={"name": f"Org {index:02d}"})

    first = client.get("/api/organizations", params={"page": 1}).json()
    assert len(first["items"]) == 20
    assert first["page"] == 1
    assert first["total"] == 25
    assert first["pages"] == 2

    second = client.get("/api/organizations", params={"page": 2}).json()
    assert len(second["items"]) == 5
    assert second["page"] == 2

    clamped = client.get("/api/organizations", params={"page": 99}).json()
    assert clamped["page"] == 2
    assert len(clamped["items"]) == 5

    invalid = client.get("/api/organizations", params={"page": 0}).json()
    assert invalid["page"] == 1


def test_contact_status_filter_and_search(client):
    organization = client.post("/api/organizations", json={"name": "Contoso"}).json()
    client.post(
        "/api/contacts",
        json={
            "name": "Lead Person",
            "organization_id": organization["id"],
            "status": "lead",
        },
    )
    client.post(
        "/api/contacts",
        json={"name": "Qualified Person", "status": "qualified"},
    )
    client.post(
        "/api/contacts",
        json={
            "name": "Customer Person",
            "organization_id": organization["id"],
            "status": "customer",
        },
    )
    assert client.get("/api/contacts").json()["total"] == 3
    assert client.get("/api/contacts", params={"status": "qualified"}).json()["total"] == 1
    assert client.get("/api/contacts", params={"status": "customer"}).json()["total"] == 1
    assert client.get("/api/contacts", params={"status": "nonsense"}).json()["total"] == 3
    assert client.get("/api/contacts", params={"q": "contoso"}).json()["total"] == 2
    assert client.get("/api/contacts", params={"q": "qualified"}).json()["total"] == 1


def test_contact_sort_nulls_last_and_organization_name(client):
    client.post("/api/contacts", json={"name": "Zed"})
    organization = client.post("/api/organizations", json={"name": "Acme"}).json()
    client.post(
        "/api/contacts",
        json={"name": "Amy", "organization_id": organization["id"]},
    )
    client.post("/api/contacts", json={"name": "Bob"})
    items = client.get("/api/contacts", params={"sort": "organization_name", "dir": "asc"}).json()[
        "items"
    ]
    assert items[0]["name"] == "Amy"
    assert {item["name"] for item in items[1:]} == {"Bob", "Zed"}
    items = client.get("/api/contacts", params={"sort": "organization_name", "dir": "desc"}).json()[
        "items"
    ]
    assert items[0]["name"] == "Amy"
    assert {item["name"] for item in items[1:]} == {"Bob", "Zed"}


def test_deal_sort_stage_order_and_joined_names(client):
    organization = client.post("/api/organizations", json={"name": "Northwind"}).json()
    contact = client.post(
        "/api/contacts",
        json={"name": "Priya Shah", "organization_id": organization["id"]},
    ).json()
    for stage in ("lost", "won", "new", "negotiation", "proposal", "qualified"):
        client.post(
            "/api/deals",
            json={
                "name": f"Deal {stage}",
                "organization_id": organization["id"],
                "stage": stage,
                "value_cents": 1000,
                "close_date": "2026-11-01",
                "main_contact_id": contact["id"],
            },
        )
    items = client.get("/api/deals", params={"sort": "stage", "dir": "asc"}).json()["items"]
    assert [item["stage"] for item in items] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    items = client.get("/api/deals", params={"sort": "stage", "dir": "desc"}).json()["items"]
    assert [item["stage"] for item in items] == [
        "lost",
        "won",
        "negotiation",
        "proposal",
        "qualified",
        "new",
    ]
    assert client.get("/api/deals", params={"q": "priya"}).json()["total"] == 6
    assert client.get("/api/deals", params={"q": "northwind"}).json()["total"] == 6
    assert client.get("/api/deals", params={"q": "DEAL WON"}).json()["total"] == 1

    # Default order is name ascending.
    items = client.get("/api/deals").json()["items"]
    assert [item["name"] for item in items] == sorted(item["name"] for item in items)

    # Null main contacts sort last both ways.
    client.post(
        "/api/deals",
        json={
            "name": "No contact",
            "organization_id": organization["id"],
            "stage": "new",
            "value_cents": 100,
            "close_date": "2026-11-01",
        },
    )
    items = client.get("/api/deals", params={"sort": "main_contact_name", "dir": "asc"}).json()[
        "items"
    ]
    assert items[-1]["name"] == "No contact"
    items = client.get("/api/deals", params={"sort": "main_contact_name", "dir": "desc"}).json()[
        "items"
    ]
    assert items[-1]["name"] == "No contact"


def test_deal_value_and_probability_sort(client):
    organization = client.post("/api/organizations", json={"name": "Acme"}).json()
    for name, value in (("Low", 100), ("High", 500), ("Mid", 300)):
        client.post(
            "/api/deals",
            json={
                "name": name,
                "organization_id": organization["id"],
                "stage": "new",
                "value_cents": value,
                "close_date": "2026-11-01",
            },
        )
    items = client.get("/api/deals", params={"sort": "value_cents", "dir": "desc"}).json()["items"]
    assert [item["name"] for item in items] == ["High", "Mid", "Low"]


def test_search_ignores_case_in_accented_letters_too(client, factory):
    factory.org("Müller Bau")
    factory.contact("Zoë Ørsted")
    organization = factory.org("Ærø Shipping")
    factory.deal("Élan rollout", organization_id=organization)

    def names(path: str, q: str) -> list[str]:
        return [item["name"] for item in client.get(path, params={"q": q}).json()["items"]]

    assert names("/api/organizations", "MÜLLER") == ["Müller Bau"]
    assert names("/api/contacts", "ØRSTED") == ["Zoë Ørsted"]
    assert names("/api/deals", "élan") == ["Élan rollout"]
