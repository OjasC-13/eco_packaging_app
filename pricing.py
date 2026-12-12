"""Product catalog, Maharashtra B2B pricing tiers, and unit-economics calculator."""

from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class ProductSpec:
    id: str
    name: str
    category: str
    description: str
    default_gsm: str
    available_sizes: List[str]
    base_unit_price_inr: float  # Selling price per piece at 500 pcs (plain)
    wholesale_cost_inr: float   # Typical wholesale / manufacturing cost per piece
    print_addon_selling_inr: float  # Extra per piece for custom logo printing (1-2 color)
    print_addon_cost_inr: float     # Extra cost per piece for screen/flexo print job
    gst_percent: float


PRODUCTS: Dict[str, ProductSpec] = {
    "v_bottom_kraft": ProductSpec(
        id="v_bottom_kraft",
        name="V-Bottom Kraft Paper Bag",
        category="Kirana & Pharmacy",
        description="Lightweight uncoated kraft bags for medical stores, dry fruits, and kirana groceries.",
        default_gsm="70 GSM",
        available_sizes=["Small (6x9 in)", "Medium (8x11 in)", "Large (10x13 in)"],
        base_unit_price_inr=2.20,
        wholesale_cost_inr=1.55,
        print_addon_selling_inr=0.75,
        print_addon_cost_inr=0.40,
        gst_percent=18.0,
    ),
    "square_bottom_sos": ProductSpec(
        id="square_bottom_sos",
        name="Square-Bottom SOS Grocery Bag",
        category="Restaurants & Supermarkets",
        description="Self-opening flat-bottom stand-up bag ideal for Swiggy/Zomato takeaways & groceries.",
        default_gsm="100 GSM",
        available_sizes=["Medium (8x5x10 in)", "Large (10x6x12 in)", "Jumbo (12x7x14 in)"],
        base_unit_price_inr=5.50,
        wholesale_cost_inr=3.90,
        print_addon_selling_inr=1.20,
        print_addon_cost_inr=0.65,
        gst_percent=18.0,
    ),
    "twisted_handle_bag": ProductSpec(
        id="twisted_handle_bag",
        name="Twisted-Handle Carry Bag",
        category="Bakeries, Mithai & Boutiques",
        description="Premium kraft carry bag with strong twisted paper handles for cakes, sweets, and apparel.",
        default_gsm="120 GSM",
        available_sizes=["Compact (8x4x10 in)", "Bakery (10x6x10 in)", "Boutique (12x5x15 in)"],
        base_unit_price_inr=9.50,
        wholesale_cost_inr=6.70,
        print_addon_selling_inr=1.80,
        print_addon_cost_inr=0.90,
        gst_percent=18.0,
    ),
    "corrugated_bakery_box": ProductSpec(
        id="corrugated_bakery_box",
        name="Corrugated Pizza / Cake Box",
        category="Bakeries & Cloud Kitchens",
        description="Food-grade 3-ply virgin kraft corrugated box, plastic-free & oil-resistant.",
        default_gsm="3-Ply E-Flute",
        available_sizes=["8x8x2 in (Mini)", "10x10x2 in (Pizza/Pastry)", "10x10x5 in (1kg Cake)"],
        base_unit_price_inr=16.00,
        wholesale_cost_inr=11.40,
        print_addon_selling_inr=2.50,
        print_addon_cost_inr=1.25,
        gst_percent=18.0,
    ),
    "bagasse_meal_box": ProductSpec(
        id="bagasse_meal_box",
        name="Sugarcane Bagasse Clamshell Box",
        category="Restaurants & Tiffins",
        description="100% compostable sugarcane-pulp meal container replacing banned thermocol/plastic tubs.",
        default_gsm="Biodegradable Pulp",
        available_sizes=["Single Compartment (600ml)", "3-CP Thali Tray", "5-CP Meal Box"],
        base_unit_price_inr=9.00,
        wholesale_cost_inr=6.50,
        print_addon_selling_inr=1.50,
        print_addon_cost_inr=0.80,
        gst_percent=18.0,
    ),
}

SIZE_MULTIPLIERS: Dict[str, float] = {
    "Small (6x9 in)": 0.85,
    "Medium (8x11 in)": 1.00,
    "Large (10x13 in)": 1.25,
    "Medium (8x5x10 in)": 1.00,
    "Large (10x6x12 in)": 1.22,
    "Jumbo (12x7x14 in)": 1.45,
    "Compact (8x4x10 in)": 0.90,
    "Bakery (10x6x10 in)": 1.00,
    "Boutique (12x5x15 in)": 1.28,
    "8x8x2 in (Mini)": 0.85,
    "10x10x2 in (Pizza/Pastry)": 1.00,
    "10x10x5 in (1kg Cake)": 1.35,
    "Single Compartment (600ml)": 0.88,
    "3-CP Thali Tray": 1.00,
    "5-CP Meal Box": 1.32,
}


def volume_discount_rate(quantity: int) -> float:
    """Return bulk discount fraction based on order quantity."""
    if quantity >= 10000:
        return 0.16
    if quantity >= 5000:
        return 0.12
    if quantity >= 2500:
        return 0.08
    if quantity >= 1000:
        return 0.04
    return 0.0


def calculate_quote(
    product_id: str,
    size: str,
    quantity: int,
    custom_print: bool,
    print_colors: int = 1,
) -> dict:
    """Compute customer quote + internal founder margin estimates."""
    if product_id not in PRODUCTS:
        raise ValueError(f"Unknown product_id: {product_id}")

    product = PRODUCTS[product_id]
    safe_qty = max(500, min(quantity, 100000))
    size_mult = SIZE_MULTIPLIERS.get(size, 1.0)
    discount = volume_discount_rate(safe_qty)

    base_unit = product.base_unit_price_inr * size_mult
    cost_unit = product.wholesale_cost_inr * size_mult

    print_sell = 0.0
    print_cost = 0.0
    if custom_print:
        color_factor = 1.0 if print_colors <= 1 else 1.45
        print_sell = product.print_addon_selling_inr * color_factor
        print_cost = product.print_addon_cost_inr * color_factor

    discounted_unit_price = round((base_unit * (1.0 - discount)) + print_sell, 2)
    estimated_unit_cost = round((cost_unit * (1.0 - discount * 0.7)) + print_cost, 2)

    subtotal = round(discounted_unit_price * safe_qty, 2)
    gst_amount = round(subtotal * (product.gst_percent / 100.0), 2)
    total_payable = round(subtotal + gst_amount, 2)
    advance_50_percent = round(total_payable * 0.50, 2)

    estimated_cost_total = round(estimated_unit_cost * safe_qty, 2)
    estimated_founder_profit = round(subtotal - estimated_cost_total, 2)
    profit_margin_percent = round(
        (estimated_founder_profit / subtotal) * 100.0, 1
    ) if subtotal > 0 else 0.0

    return {
        "product_id": product.id,
        "product_name": product.name,
        "size": size if size in product.available_sizes else product.available_sizes[0],
        "gsm": product.default_gsm,
        "quantity": safe_qty,
        "custom_print": custom_print,
        "print_colors": print_colors if custom_print else 0,
        "bulk_discount_percent": int(discount * 100),
        "unit_price_inr": discounted_unit_price,
        "subtotal_inr": subtotal,
        "gst_percent": product.gst_percent,
        "gst_amount_inr": gst_amount,
        "total_payable_inr": total_payable,
        "advance_50_percent_inr": advance_50_percent,
        "estimated_cost_total_inr": estimated_cost_total,
        "estimated_founder_profit_inr": estimated_founder_profit,
        "profit_margin_percent": profit_margin_percent,
    }


def serialize_catalog() -> List[dict]:
    """Return JSON-friendly catalog items for the frontend."""
    return [
        {
            "id": p.id,
            "name": p.name,
            "category": p.category,
            "description": p.description,
            "default_gsm": p.default_gsm,
            "available_sizes": p.available_sizes,
            "base_unit_price_inr": p.base_unit_price_inr,
            "print_addon_selling_inr": p.print_addon_selling_inr,
            "gst_percent": p.gst_percent,
        }
        for p in PRODUCTS.values()
    ]
