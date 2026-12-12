# Sahyadri EcoPacks — Maharashtra B2B Eco-Packaging Web App

A ready-to-run **Python / FastAPI + HTML/CSS/JS** web application designed to help you sell **Maharashtra Plastic-Ban compliant** eco-friendly packaging (kraft paper bags, corrugated cake/pizza boxes, and sugarcane bagasse meal containers) to local bakeries, kirana stores, pharmacies, mithai shops, and restaurants.

## Key Features
* **Live Custom Packaging Designer (SVG Mockup):** Customers enter their shop name, city, tagline, paper shade, and ink color to preview their bag or box in real time.
* **AI Packaging & Marathi/English Tagline Advisor:**
  * Works **immediately out of the box** in **Smart Demo Mode** (zero API key needed).
  * Automatically upgrades to **Live Gemini AI** (`gemini-2.5-flash`) when you add a `GEMINI_API_KEY` in `.env`.
* **Instant B2B Quote & Bulk Discount Engine:** Calculates per-piece price, bulk discounts (4%–16%), 18% GST, total payable, and 50% advance booking amount.
* **WhatsApp + UPI Booking Flow:** Saves leads into SQLite (`data/orders.db`) and generates a pre-filled WhatsApp order message + `upi://pay` link for 50% advance collection.
* **PIN-Protected Founder Dashboard:** Tracks all leads, quoted revenue, **estimated founder net profit**, and order status (`New Lead` → `Quoted` → `Advance Paid` → `In Production` → `Delivered`).

---

## Quick Start (Local)

1. **Create & activate a virtual environment:**
   ```bash
   cd "/Users/ojas/Documents/Case Studies/eco_packaging_app"
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

2. **Configure your WhatsApp, UPI & optional Gemini API key:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   * Set `FOUNDER_WHATSAPP="91XXXXXXXXXX"` (your WhatsApp number with `91` country code)
   * Set `FOUNDER_UPI_ID="yourname@okaxis"` (your real UPI ID)
   * Set `ADMIN_PIN="your-secret-pin"` (change from `1234` before going live!)
   * *(Optional)* Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/) and paste it into `GEMINI_API_KEY`.

3. **Run the server:**
   ```bash
   uvicorn app:app --reload --port 8000
   ```
   Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser.

---

## How to Actually Earn With This App
1. **Walk into 15–20 local bakeries, cafes, kiranas, and sweet shops** with this app open on your phone/laptop.
2. Type their shop name on the spot, click **Generate AI Concept**, and show them **their own shop name & Marathi tagline printed on a paper bag**.
3. Give them the exact quote for **500 or 1,000 pieces** (big factories refuse orders under 5,000–10,000 pcs, which is your advantage).
4. Collect **50% advance via UPI**, place the bulk/printing order with your Bhiwandi/Pune/Nagpur supplier, deliver, and collect the remaining 50%.

## Contributors

- [Nexus-pog](https://github.com/Nexus-pog)
