"""AI Packaging Advisor supporting Live Gemini API + Smart Demo/Offline Mode."""

import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict


BUSINESS_PRESETS: Dict[str, Dict[str, Any]] = {
    "bakery": {
        "recommended_product": "twisted_handle_bag",
        "recommended_gsm": "120 GSM Virgin Kraft (plus 3-Ply E-Flute for 1kg Cake Boxes)",
        "english_tagline": "Freshly Baked, Plastic-Free & Packed with Care.",
        "marathi_tagline": "ताज्या बेकरीची चव, आता १००% पर्यावरणपूरक पॅकिंगमध्ये!",
        "compliance_note": (
            "100% compliant with Maharashtra Plastic & Thermocol Ban. Uses unlaminated kraft "
            "and water-based food-safe inks (zero PE coating)."
        ),
        "upsell_bundle": "Pair 1,000 Twisted-Handle Bags with 500 Corrugated 1kg Cake Boxes to save ~10%.",
    },
    "kirana": {
        "recommended_product": "v_bottom_kraft",
        "recommended_gsm": "70–80 GSM Heavy-Duty Recycled Kraft",
        "english_tagline": "Your Trusted Neighbourhood Kirana — Clean, Green & Strong.",
        "marathi_tagline": "विश्वासू किराणा दुकान — प्लॅस्टिकमुक्त महाराष्ट्राचा अभिमान!",
        "compliance_note": (
            "Replaces banned single-use plastic & non-woven carry bags. Safe from municipal plastic-ban fines."
        ),
        "upsell_bundle": "Keep 2,000 Small (1kg) + 1,000 Medium (3kg) V-Bottom bags for fast counter billing.",
    },
    "pharmacy": {
        "recommended_product": "v_bottom_kraft",
        "recommended_gsm": "60–70 GSM Crisp Medical Kraft",
        "english_tagline": "Hygienic Care. Zero Plastic.",
        "marathi_tagline": "आरोग्याची काळजी, पर्यावरणाची जबाबदारी.",
        "compliance_note": (
            "Meets Maharashtra pharmacy packaging norms without plastic pouches or laminated sleeves."
        ),
        "upsell_bundle": "Add printed WhatsApp home-delivery number on the front face for repeat medicine orders.",
    },
    "restaurant": {
        "recommended_product": "square_bottom_sos",
        "recommended_gsm": "100–120 GSM Grease-Resistant Kraft + Bagasse Clamshells",
        "english_tagline": "Hot Meals. Zero Plastic Guilt.",
        "marathi_tagline": "गरमागरम चविष्ट जेवण, प्लॅस्टिकमुक्त सुरक्षित पॅकिंगसह!",
        "compliance_note": (
            "Sugarcane bagasse containers + SOS flat-bottom kraft bags fully replace banned thermocol & plastic tubs."
        ),
        "upsell_bundle": "Bundle 1,000 SOS Takeaway Bags + 1,000 3-CP Bagasse Meal Boxes for Swiggy/Zomato orders.",
    },
    "mithai": {
        "recommended_product": "twisted_handle_bag",
        "recommended_gsm": "120–140 GSM Wide-Gusset Kraft",
        "english_tagline": "Tradition & Sweetness Wrapped Sustainably.",
        "marathi_tagline": "गोड सणांचा आनंद, पर्यावरणपूरक पॅकिंगच्या सोबतीने!",
        "compliance_note": (
            "Wide square gusset holds 1kg/2kg mithai boxes flat without tearing, 100% plastic-free."
        ),
        "upsell_bundle": "Pre-print festive Diwali/Ganpati wishes in Marathi to increase repeat gifting orders.",
    },
    "boutique": {
        "recommended_product": "twisted_handle_bag",
        "recommended_gsm": "140–150 GSM Premium Textured Kraft",
        "english_tagline": "Crafted Style. Conscious Packaging.",
        "marathi_tagline": "आधुनिक फॅशन, निसर्गस्नेही पॅकिंग.",
        "compliance_note": (
            "Replaces banned non-woven & glossy plastic shopping bags with a high-end boutique paper bag."
        ),
        "upsell_bundle": "Use 2-color metallic/terracotta screen print + QR code linking to your Instagram page.",
    },
}


def _build_demo_response(
    shop_name: str,
    business_type: str,
    city: str,
    product_name: str,
    mode: str = "demo",
    note: str = "",
) -> dict:
    preset = BUSINESS_PRESETS.get(business_type, BUSINESS_PRESETS["bakery"])
    clean_shop = shop_name.strip() or "Your Shop"
    clean_city = city.strip() or "Maharashtra"

    return {
        "mode": mode,
        "mode_label": "Smart Demo Mode (No API Key Needed)" if mode == "demo" else "Smart Fallback Mode",
        "note": note,
        "shop_name": clean_shop,
        "city": clean_city,
        "recommended_gsm": preset["recommended_gsm"],
        "recommended_product_id": preset["recommended_product"],
        "english_tagline": f"{clean_shop} — {preset['english_tagline']}",
        "marathi_tagline": preset["marathi_tagline"],
        "print_layout_tip": (
            f"Print '{clean_shop}' bold at center, add '{clean_city}' + WhatsApp order number below, "
            f"and place a small '100% Plastic-Free Maharashtra' leaf icon at the bottom corner for {product_name}."
        ),
        "compliance_note": preset["compliance_note"],
        "upsell_bundle": preset["upsell_bundle"],
    }


def generate_packaging_concept(
    shop_name: str,
    business_type: str,
    city: str,
    product_name: str,
    quantity: int,
) -> dict:
    """Generate tailored packaging advice using Gemini API if configured, else smart offline mode."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    if not api_key:
        return _build_demo_response(shop_name, business_type, city, product_name, mode="demo")

    prompt = (
        "You are an expert B2B eco-packaging consultant in Maharashtra, India.\n"
        f"Client shop: {shop_name or 'Local Store'}\n"
        f"Business category: {business_type}\n"
        f"City/District in Maharashtra: {city or 'Pune'}\n"
        f"Selected product: {product_name} (Quantity: {quantity} pcs)\n\n"
        "Return ONLY valid JSON with these exact keys:\n"
        "- recommended_gsm (string, realistic kraft GSM or box ply)\n"
        "- english_tagline (string, short catchy print slogan max 10 words)\n"
        "- marathi_tagline (string, natural Marathi slogan in Devanagari max 10 words)\n"
        "- print_layout_tip (string, concise 1-2 sentence print placement tip)\n"
        "- compliance_note (string, short Maharashtra Plastic Ban compliance point)\n"
        "- upsell_bundle (string, practical bundle suggestion to boost durability/value)\n"
    )

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.6,
            "responseMimeType": "application/json",
        },
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        text = body["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
        preset = BUSINESS_PRESETS.get(business_type, BUSINESS_PRESETS["bakery"])
        return {
            "mode": "gemini_live",
            "mode_label": f"Live Gemini AI ({model})",
            "note": "",
            "shop_name": shop_name.strip() or "Your Shop",
            "city": city.strip() or "Maharashtra",
            "recommended_gsm": str(parsed.get("recommended_gsm", preset["recommended_gsm"])),
            "recommended_product_id": preset["recommended_product"],
            "english_tagline": str(parsed.get("english_tagline", preset["english_tagline"])),
            "marathi_tagline": str(parsed.get("marathi_tagline", preset["marathi_tagline"])),
            "print_layout_tip": str(parsed.get("print_layout_tip", "")),
            "compliance_note": str(parsed.get("compliance_note", preset["compliance_note"])),
            "upsell_bundle": str(parsed.get("upsell_bundle", preset["upsell_bundle"])),
        }
    except (urllib.error.URLError, KeyError, IndexError, json.JSONDecodeError, TimeoutError) as exc:
        return _build_demo_response(
            shop_name,
            business_type,
            city,
            product_name,
            mode="demo_fallback",
            note=f"Gemini API fallback used ({type(exc).__name__}).",
        )
