"""FastAPI backend for the Maharashtra B2B Eco-Packaging Web App."""

import hmac
import os
import urllib.parse
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from ai_advisor import generate_packaging_concept
from db import VALID_STATUSES, create_order, init_db, list_orders, update_order_status
from pricing import PRODUCTS, calculate_quote, serialize_catalog

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

load_dotenv(BASE_DIR / ".env")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Sahyadri EcoPacks — Maharashtra B2B Packaging Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class QuoteRequest(BaseModel):
    product_id: str
    size: str
    quantity: int = Field(ge=500, le=100000)
    custom_print: bool = True
    print_colors: int = Field(default=1, ge=1, le=2)


class AIDesignRequest(BaseModel):
    shop_name: str = Field(default="", max_length=120)
    business_type: str = Field(default="bakery", max_length=40)
    city: str = Field(default="Pune", max_length=80)
    product_id: str = Field(default="twisted_handle_bag")
    quantity: int = Field(default=1000, ge=500, le=100000)


class OrderRequest(BaseModel):
    customer_name: str = Field(min_length=2, max_length=100)
    shop_name: str = Field(min_length=2, max_length=120)
    business_type: str = Field(default="bakery", max_length=40)
    city: str = Field(min_length=2, max_length=80)
    phone: str = Field(min_length=10, max_length=20)
    product_id: str
    size: str
    quantity: int = Field(ge=500, le=100000)
    custom_print: bool = True
    print_colors: int = Field(default=1, ge=1, le=2)
    kraft_color: str = Field(default="Natural Brown", max_length=40)
    ink_color: str = Field(default="#14532d", max_length=30)
    tagline: str = Field(default="", max_length=160)
    notes: str = Field(default="", max_length=400)


class StatusUpdateRequest(BaseModel):
    status: str


def _require_admin(x_admin_pin: Optional[str]) -> None:
    expected = os.getenv("ADMIN_PIN", "1234")
    if not x_admin_pin or not hmac.compare_digest(x_admin_pin, expected):
        raise HTTPException(status_code=401, detail="Invalid Admin PIN")


def _public_config() -> dict:
    has_gemini = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "brand_name": os.getenv("BRAND_NAME", "Sahyadri EcoPacks"),
        "ai_mode": "gemini_live" if has_gemini else "demo",
        "founder_whatsapp": os.getenv("FOUNDER_WHATSAPP", "919876543210"),
        "founder_upi_id": os.getenv("FOUNDER_UPI_ID", "yourname@okaxis"),
        "founder_upi_name": os.getenv("FOUNDER_UPI_NAME", "Sahyadri EcoPacks"),
    }


@app.get("/")
async def serve_home():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/config")
async def get_config():
    return _public_config()


@app.get("/api/catalog")
async def get_catalog():
    return {"products": serialize_catalog()}


@app.post("/api/quote")
async def post_quote(req: QuoteRequest):
    try:
        quote = calculate_quote(
            product_id=req.product_id,
            size=req.size,
            quantity=req.quantity,
            custom_print=req.custom_print,
            print_colors=req.print_colors,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    # Do not expose internal founder profit in public customer quote endpoint
    public_fields = {
        k: v
        for k, v in quote.items()
        if k not in ("estimated_cost_total_inr", "estimated_founder_profit_inr", "profit_margin_percent")
    }
    return public_fields


@app.post("/api/ai/design")
async def post_ai_design(req: AIDesignRequest):
    product = PRODUCTS.get(req.product_id)
    product_name = product.name if product else "Eco Kraft Bag"
    return generate_packaging_concept(
        shop_name=req.shop_name,
        business_type=req.business_type,
        city=req.city,
        product_name=product_name,
        quantity=req.quantity,
    )


@app.post("/api/orders")
async def post_order(req: OrderRequest):
    try:
        quote = calculate_quote(
            product_id=req.product_id,
            size=req.size,
            quantity=req.quantity,
            custom_print=req.custom_print,
            print_colors=req.print_colors,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    record = {
        "customer_name": req.customer_name.strip(),
        "shop_name": req.shop_name.strip(),
        "business_type": req.business_type.strip(),
        "city": req.city.strip(),
        "phone": req.phone.strip(),
        "product_id": quote["product_id"],
        "product_name": quote["product_name"],
        "size": quote["size"],
        "quantity": quote["quantity"],
        "custom_print": quote["custom_print"],
        "print_colors": quote["print_colors"],
        "kraft_color": req.kraft_color.strip(),
        "ink_color": req.ink_color.strip(),
        "tagline": req.tagline.strip(),
        "unit_price_inr": quote["unit_price_inr"],
        "subtotal_inr": quote["subtotal_inr"],
        "gst_amount_inr": quote["gst_amount_inr"],
        "total_payable_inr": quote["total_payable_inr"],
        "advance_50_percent_inr": quote["advance_50_percent_inr"],
        "estimated_founder_profit_inr": quote["estimated_founder_profit_inr"],
        "notes": req.notes.strip(),
    }
    saved = create_order(record)

    cfg = _public_config()
    wa_digits = "".join(ch for ch in cfg["founder_whatsapp"] if ch.isdigit())
    wa_text = (
        f"Hello {cfg['brand_name']}! New B2B Eco-Packaging Order {saved['order_code']}\n"
        f"Shop: {saved['shop_name']} ({saved['city']})\n"
        f"Contact: {saved['customer_name']} - {saved['phone']}\n"
        f"Item: {saved['product_name']} | {saved['size']}\n"
        f"Qty: {saved['quantity']} pcs | Print: {'Yes' if saved['custom_print'] else 'Plain'}\n"
        f"Total (incl GST): Rs {saved['total_payable_inr']:,.2f}\n"
        f"50% Advance: Rs {saved['advance_50_percent_inr']:,.2f}"
    )
    whatsapp_url = f"https://wa.me/{wa_digits}?text={urllib.parse.quote(wa_text)}"

    upi_params = urllib.parse.urlencode(
        {
            "pa": cfg["founder_upi_id"],
            "pn": cfg["founder_upi_name"],
            "am": f"{saved['advance_50_percent_inr']:.2f}",
            "cu": "INR",
            "tn": f"Advance {saved['order_code']}",
        }
    )
    upi_url = f"upi://pay?{upi_params}"

    return {
        "order_code": saved["order_code"],
        "total_payable_inr": saved["total_payable_inr"],
        "advance_50_percent_inr": saved["advance_50_percent_inr"],
        "whatsapp_url": whatsapp_url,
        "upi_url": upi_url,
        "upi_id": cfg["founder_upi_id"],
    }


@app.get("/api/admin/orders")
async def admin_get_orders(x_admin_pin: Optional[str] = Header(default=None)):
    _require_admin(x_admin_pin)
    orders = list_orders()
    total_revenue = round(sum(o["total_payable_inr"] for o in orders), 2)
    total_profit = round(sum(o["estimated_founder_profit_inr"] for o in orders), 2)
    return {
        "orders": orders,
        "valid_statuses": list(VALID_STATUSES),
        "summary": {
            "total_orders": len(orders),
            "total_revenue_inr": total_revenue,
            "total_estimated_profit_inr": total_profit,
        },
    }


@app.patch("/api/admin/orders/{order_id}")
async def admin_update_order(
    order_id: int,
    req: StatusUpdateRequest,
    x_admin_pin: Optional[str] = Header(default=None),
):
    _require_admin(x_admin_pin)
    try:
        updated = update_order_status(order_id, req.status)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if not updated:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"order": updated}
