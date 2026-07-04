"""Backend integration tests for CASEBOX."""
import os
import io
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8000").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@drop-box.com")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin@123")


def auth_payload(email, password):
    import time
    return {
        "email": email,
        "password": password,
        "_formLoadedAt": int(time.time() * 1000) - 5000,
        "_honeypot": "",
    }


@pytest.fixture(scope="session")
def s():
    return requests.Session()


@pytest.fixture(scope="session")
def admin_token(s):
    r = s.post(f"{API}/auth/login", json=auth_payload(ADMIN_EMAIL, ADMIN_PASSWORD))
    assert r.status_code == 200, r.text
    data = r.json()
    assert "access_token" in data and data["user"]["role"] == "admin"
    return data["access_token"]


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# --- Health ---
def test_health(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# --- Brands ---
def test_brands_seeded(s):
    r = s.get(f"{API}/brands")
    assert r.status_code == 200
    brands = r.json()
    names = {b["name"] for b in brands}
    expected = {"Apple", "Samsung", "Xiaomi", "Vivo", "Oppo", "OnePlus", "Google Pixel"}
    assert expected.issubset(names), f"Missing brands: {expected - names}"
    assert len(brands) >= 7


# --- Models ---
def test_models_by_brand(s):
    brands = s.get(f"{API}/brands").json()
    apple = next(b for b in brands if b["name"] == "Apple")
    r = s.get(f"{API}/models", params={"brand_id": apple["id"]})
    assert r.status_code == 200
    models = r.json()
    assert len(models) > 0
    assert all(m["brand_id"] == apple["id"] for m in models)


# --- Products ---
def test_products_seeded(s):
    r = s.get(f"{API}/products")
    assert r.status_code == 200
    products = r.json()
    by_name = {p["name"]: p["price"] for p in products}
    assert by_name.get("Silicone Case") == 299.0
    assert by_name.get("Transparent Case") == 349.0
    assert by_name.get("Matte Case") == 399.0
    assert by_name.get("Glass Case") == 499.0


# --- Settings ---
def test_settings_get(s):
    r = s.get(f"{API}/settings")
    assert r.status_code == 200
    d = r.json()
    for k in ("upi_id", "merchant_name", "whatsapp_number", "currency"):
        assert k in d


# --- Auth ---
def test_auth_me_with_token(s, auth_headers):
    r = s.get(f"{API}/auth/me", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["email"] == ADMIN_EMAIL


def test_auth_me_no_token():
    r = requests.get(f"{API}/auth/me")
    assert r.status_code == 401


def test_auth_login_sets_cookie():
    sess = requests.Session()
    r = sess.post(f"{API}/auth/login", json=auth_payload(ADMIN_EMAIL, ADMIN_PASSWORD))
    assert r.status_code == 200
    assert "access_token" in sess.cookies, "httpOnly cookie not set"


# --- Upload + static serve ---
PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc\xf8\x0f"
    b"\x00\x01\x01\x01\x00\x1b\xb6\xee\x56\x00\x00\x00\x00IEND\xaeB`\x82"
)


@pytest.fixture(scope="session")
def uploaded_design_url(s):
    files = {"file": ("test.png", io.BytesIO(PNG_BYTES), "image/png")}
    r = s.post(f"{API}/upload/design", files=files)
    assert r.status_code == 200, r.text
    url = r.json()["url"]
    assert "/api/uploads/designs/" in url
    return url


def test_upload_design_and_static_serve(s, uploaded_design_url):
    r = s.get(uploaded_design_url)
    assert r.status_code == 200
    assert len(r.content) > 0


# --- Catalog image uploads ---
def test_create_brand_without_logo(s, auth_headers):
    name = f"TEST_AutoBrand_{os.urandom(3).hex()}"
    r = s.post(f"{API}/brands", headers=auth_headers, json={"name": name})
    assert r.status_code == 200, r.text
    brand = r.json()
    assert not brand.get("logo_url")
    s.delete(f"{API}/brands/{brand['id']}", headers=auth_headers)


def test_create_brand_with_logo(s, auth_headers):
    name = f"TEST_Brand_{os.urandom(3).hex()}"
    files = {"file": ("logo.png", io.BytesIO(PNG_BYTES), "image/png")}
    data = {"name": name}
    r = s.post(f"{API}/brands", headers=auth_headers, data=data, files=files)
    assert r.status_code == 200, r.text
    brand = r.json()
    assert brand["name"] == name
    assert brand["logo_url"] and "/api/uploads/brands/" in brand["logo_url"]

    listed = s.get(f"{API}/brands").json()
    match = next(b for b in listed if b["id"] == brand["id"])
    assert match["logo_url"] == brand["logo_url"]

    img = s.get(brand["logo_url"])
    assert img.status_code == 200
    assert len(img.content) > 0

    s.delete(f"{API}/brands/{brand['id']}", headers=auth_headers)


def test_create_model_with_image(s, auth_headers):
    brands = s.get(f"{API}/brands").json()
    apple = next(b for b in brands if b["name"] == "Apple")
    name = f"TEST_Model_{os.urandom(3).hex()}"
    files = {"file": ("model.png", io.BytesIO(PNG_BYTES), "image/png")}
    data = {"name": name, "brand_id": apple["id"]}
    r = s.post(f"{API}/models", headers=auth_headers, data=data, files=files)
    assert r.status_code == 200, r.text
    model = r.json()
    assert model["name"] == name
    assert model["image_url"] and "/api/uploads/models/" in model["image_url"]

    listed = s.get(f"{API}/models", params={"brand_id": apple["id"]}).json()
    match = next(m for m in listed if m["id"] == model["id"])
    assert match["image_url"] == model["image_url"]

    img = s.get(model["image_url"])
    assert img.status_code == 200
    assert len(img.content) > 0

    s.delete(f"{API}/models/{model['id']}", headers=auth_headers)


def test_patch_brand_logo(s, auth_headers):
    name = f"TEST_PatchBrand_{os.urandom(3).hex()}"
    r = s.post(f"{API}/brands", headers=auth_headers, json={"name": name})
    assert r.status_code == 200, r.text
    brand = r.json()
    assert brand["logo_url"] and "/api/uploads/brands/" in brand["logo_url"]
    old_logo = brand["logo_url"]

    files = {"file": ("logo.png", io.BytesIO(PNG_BYTES), "image/png")}
    r = s.patch(f"{API}/brands/{brand['id']}", headers=auth_headers, files=files)
    assert r.status_code == 200, r.text
    updated = r.json()
    assert updated["logo_url"] and "/api/uploads/brands/" in updated["logo_url"]
    assert updated["logo_url"] != old_logo

    s.delete(f"{API}/brands/{brand['id']}", headers=auth_headers)


# --- Orders ---
@pytest.fixture(scope="session")
def order_id(s, uploaded_design_url):
    brands = s.get(f"{API}/brands").json()
    apple = next(b for b in brands if b["name"] == "Apple")
    models = s.get(f"{API}/models", params={"brand_id": apple["id"]}).json()
    products = s.get(f"{API}/products").json()
    p = next(p for p in products if p["name"] == "Silicone Case")
    payload = {
        "customer_name": "TEST_Buyer",
        "phone": "9999999999",
        "email": "test@example.com",
        "address": "123 Street",
        "state": "Karnataka",
        "pincode": "560001",
        "brand_id": apple["id"], "brand_name": apple["name"],
        "model_id": models[0]["id"], "model_name": models[0]["name"],
        "product_id": p["id"], "product_name": p["name"],
        "amount": p["price"],
        "design_url": uploaded_design_url,
    }
    r = s.post(f"{API}/orders", json=payload)
    assert r.status_code == 200, r.text
    o = r.json()
    assert o["order_id"].startswith("FRM-")
    assert o["payment_status"] == "pending"
    assert o["delivery_status"] == "pending_payment_verification"
    return o["order_id"]


def test_get_order(s, order_id):
    r = s.get(f"{API}/orders/{order_id}")
    assert r.status_code == 200
    assert r.json()["order_id"] == order_id


def test_payment_proof(s, order_id):
    r = s.post(f"{API}/orders/{order_id}/payment-proof",
               json={"utr": "UTR123456789", "screenshot_url": "/api/uploads/payments/x.png"})
    assert r.status_code == 200
    d = r.json()
    assert d["payment_status"] == "submitted"
    assert d["utr"] == "UTR123456789"


# --- Admin ---
def test_admin_orders(s, auth_headers, order_id):
    r = s.get(f"{API}/admin/orders", headers=auth_headers)
    assert r.status_code == 200
    orders = r.json()
    assert any(o["order_id"] == order_id for o in orders)


def test_admin_update_order(s, auth_headers, order_id):
    r = s.patch(f"{API}/admin/orders/{order_id}", headers=auth_headers,
                json={"payment_status": "approved", "delivery_status": "payment_approved"})
    assert r.status_code == 200
    d = r.json()
    assert d["payment_status"] == "approved"
    assert d["delivery_status"] == "payment_approved"


def test_admin_analytics(s, auth_headers):
    r = s.get(f"{API}/admin/analytics", headers=auth_headers)
    assert r.status_code == 200
    d = r.json()
    for k in ("total_orders", "pending", "approved", "shipped", "delivered", "revenue", "promo_orders", "total_discount_given"):
        assert k in d


# --- Promo codes ---
@pytest.fixture
def promo_code(s, auth_headers):
    code = f"TEST{os.urandom(3).hex().upper()}"
    r = s.post(f"{API}/admin/promo-codes", headers=auth_headers, json={
        "code": code,
        "discount_percent": 20,
        "enabled": True,
        "max_uses": 10,
        "min_amount": 200,
    })
    assert r.status_code == 200, r.text
    return r.json()


def test_promo_create_and_list(s, auth_headers, promo_code):
    r = s.get(f"{API}/admin/promo-codes", headers=auth_headers)
    assert r.status_code == 200
    codes = r.json()
    assert any(c["code"] == promo_code["code"] for c in codes)


def test_promo_generate_and_auto_create(s, auth_headers):
    r = s.get(f"{API}/admin/promo-codes/generate", headers=auth_headers)
    assert r.status_code == 200, r.text
    suggested = r.json()["code"]
    assert suggested.startswith("PROMO-")
    assert len(suggested) == 14

    r = s.post(f"{API}/admin/promo-codes", headers=auth_headers, json={
        "auto_generate": True,
        "discount_percent": 15,
        "enabled": True,
    })
    assert r.status_code == 200, r.text
    created = r.json()
    assert created["code"].startswith("PROMO-")
    assert created["discount_percent"] == 15


def test_promo_validate(s, promo_code):
    products = s.get(f"{API}/products").json()
    p = next(p for p in products if p["name"] == "Silicone Case")
    r = s.post(f"{API}/promo-codes/validate", json={"code": promo_code["code"], "product_id": p["id"]})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["valid"] is True
    assert d["discount_percent"] == 20
    assert d["subtotal"] == 299.0
    assert d["discount_amount"] == 59.8
    assert d["final_amount"] == 239.2


def test_promo_validate_invalid(s):
    products = s.get(f"{API}/products").json()
    p = products[0]
    r = s.post(f"{API}/promo-codes/validate", json={"code": "NOTAREALCODE", "product_id": p["id"]})
    assert r.status_code == 400


def test_promo_validate_disabled(s, auth_headers, promo_code):
    s.patch(f"{API}/admin/promo-codes/{promo_code['id']}", headers=auth_headers, json={"enabled": False})
    products = s.get(f"{API}/products").json()
    p = next(p for p in products if p["name"] == "Silicone Case")
    r = s.post(f"{API}/promo-codes/validate", json={"code": promo_code["code"], "product_id": p["id"]})
    assert r.status_code == 400


def test_order_with_promo(s, auth_headers, uploaded_design_url, promo_code):
    brands = s.get(f"{API}/brands").json()
    apple = next(b for b in brands if b["name"] == "Apple")
    models = s.get(f"{API}/models", params={"brand_id": apple["id"]}).json()
    products = s.get(f"{API}/products").json()
    p = next(p for p in products if p["name"] == "Silicone Case")
    payload = {
        "customer_name": "TEST_Promo",
        "phone": "8888888888",
        "email": "promo@example.com",
        "address": "456 Street",
        "state": "Karnataka",
        "pincode": "560001",
        "brand_id": apple["id"], "brand_name": apple["name"],
        "model_id": models[0]["id"], "model_name": models[0]["name"],
        "product_id": p["id"], "product_name": p["name"],
        "promo_code": promo_code["code"],
        "design_url": uploaded_design_url,
    }
    r = s.post(f"{API}/orders", json=payload)
    assert r.status_code == 200, r.text
    o = r.json()
    assert o["subtotal"] == 299.0
    assert o["promo_code"] == promo_code["code"]
    assert o["discount_amount"] == 59.8
    assert o["shipping_fee"] == 80
    assert o["amount"] == 319.2

    promo = s.get(f"{API}/admin/promo-codes", headers=auth_headers).json()
    updated = next(c for c in promo if c["id"] == promo_code["id"])
    assert updated["used_count"] == 1


def test_order_without_promo_uses_product_price(s, uploaded_design_url):
    brands = s.get(f"{API}/brands").json()
    apple = next(b for b in brands if b["name"] == "Apple")
    models = s.get(f"{API}/models", params={"brand_id": apple["id"]}).json()
    products = s.get(f"{API}/products").json()
    p = next(p for p in products if p["name"] == "Matte Case")
    payload = {
        "customer_name": "TEST_NoPromo",
        "phone": "7777777777",
        "address": "789 Street",
        "state": "Karnataka",
        "pincode": "560001",
        "brand_id": apple["id"], "brand_name": apple["name"],
        "model_id": models[0]["id"], "model_name": models[0]["name"],
        "product_id": p["id"], "product_name": p["name"],
        "design_url": uploaded_design_url,
    }
    r = s.post(f"{API}/orders", json=payload)
    assert r.status_code == 200, r.text
    o = r.json()
    assert o["subtotal"] == 399.0
    assert o["shipping_fee"] == 80
    assert o["amount"] == 479.0
    assert o.get("promo_code") is None


def test_promo_delete_used_blocked(s, auth_headers, uploaded_design_url, promo_code):
    brands = s.get(f"{API}/brands").json()
    apple = next(b for b in brands if b["name"] == "Apple")
    models = s.get(f"{API}/models", params={"brand_id": apple["id"]}).json()
    products = s.get(f"{API}/products").json()
    p = next(p for p in products if p["name"] == "Silicone Case")
    s.post(f"{API}/orders", json={
        "customer_name": "TEST_Delete",
        "phone": "6666666666",
        "address": "1 St",
        "state": "Karnataka",
        "pincode": "560001",
        "brand_id": apple["id"], "brand_name": apple["name"],
        "model_id": models[0]["id"], "model_name": models[0]["name"],
        "product_id": p["id"], "product_name": p["name"],
        "promo_code": promo_code["code"],
        "design_url": uploaded_design_url,
    })
    r = s.delete(f"{API}/admin/promo-codes/{promo_code['id']}", headers=auth_headers)
    assert r.status_code == 400


# --- Popup offers ---
@pytest.fixture
def popup_offer(s, auth_headers):
    files = {"file": ("popup.png", io.BytesIO(PNG_BYTES), "image/png")}
    data = {
        "title": "TEST_Popup",
        "link_url": "/customize",
        "enabled": "true",
    }
    r = s.post(f"{API}/admin/popup-offers", headers=auth_headers, files=files, data=data)
    assert r.status_code == 200, r.text
    return r.json()


def test_popup_offer_create_and_list(s, auth_headers, popup_offer):
    r = s.get(f"{API}/admin/popup-offers", headers=auth_headers)
    assert r.status_code == 200
    offers = r.json()
    assert any(o["id"] == popup_offer["id"] for o in offers)
    assert popup_offer["title"] == "TEST_Popup"
    assert popup_offer["link_url"] == "/customize"
    assert "/api/uploads/popups/" in popup_offer["image_url"]


def test_popup_offer_active(s, popup_offer):
    r = s.get(f"{API}/popup-offers/active")
    assert r.status_code == 200
    d = r.json()
    assert d["offer"] is not None
    assert d["offer"]["id"] == popup_offer["id"]


def test_popup_offer_disabled_not_active(s, auth_headers, popup_offer):
    s.patch(f"{API}/admin/popup-offers/{popup_offer['id']}", headers=auth_headers, json={"enabled": False})
    r = s.get(f"{API}/popup-offers/active")
    assert r.status_code == 200
    active = r.json()["offer"]
    assert active is None or active["id"] != popup_offer["id"]


def test_popup_offer_delete(s, auth_headers, popup_offer):
    r = s.delete(f"{API}/admin/popup-offers/{popup_offer['id']}", headers=auth_headers)
    assert r.status_code == 200
    listed = s.get(f"{API}/admin/popup-offers", headers=auth_headers).json()
    assert not any(o["id"] == popup_offer["id"] for o in listed)


def test_admin_settings_update(s, auth_headers):
    orig = s.get(f"{API}/settings").json()
    payload = {
        "upi_id": "test@upi", "merchant_name": "TEST_Merchant",
        "whatsapp_number": "+911234567890", "currency": "INR",
    }
    r = s.put(f"{API}/settings", headers=auth_headers, json=payload)
    assert r.status_code == 200
    d = r.json()
    assert d["upi_id"] == "test@upi"
    # restore
    s.put(f"{API}/settings", headers=auth_headers, json={
        "upi_id": orig["upi_id"], "merchant_name": orig["merchant_name"],
        "whatsapp_number": orig["whatsapp_number"], "currency": orig.get("currency", "INR")})


def test_brand_create_delete_cascades_models(s, auth_headers):
    r = s.post(f"{API}/brands", headers=auth_headers, json={"name": "TEST_Brand"})
    assert r.status_code == 200
    brand = r.json()
    bid = brand["id"]
    # add a model
    rm = s.post(f"{API}/models", headers=auth_headers, json={"brand_id": bid, "name": "TEST_Model"})
    assert rm.status_code == 200
    # delete brand → should cascade models
    rd = s.delete(f"{API}/brands/{bid}", headers=auth_headers)
    assert rd.status_code == 200
    remaining = s.get(f"{API}/models", params={"brand_id": bid}).json()
    assert remaining == []
