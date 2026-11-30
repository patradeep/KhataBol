# KhataBol — Voice-First Inventory & Udhaar Ledger (Wispr Flow Hackathon)

**KhataBol** is a mobile-first Progressive Web App built in **pure JavaScript** with a **separated frontend and backend** backed by **MongoDB**.

---

## Project Structure

```
KhataBol/
├── backend/                  # Express + Mongoose + MongoDB REST API (JavaScript)
│   ├── config/db.js          # MongoDB connection & startup seeding
│   ├── models/               # Mongoose schemas: Product.js, Customer.js, Order.js
│   ├── routes/apiRoutes.js   # Clean REST endpoints (/api/*)
│   ├── controllers/          # ledgerController.js, voiceController.js
│   ├── lib/
│   │   ├── mongoStore.js     # MongoDB CRUD adapter
│   │   ├── ledgerEngine.js   # Core Khata rules (stock check, advance, discount, undo)
│   │   └── voiceAi.js        # Wispr Flow STT + Groq Whisper/LLM + Gemini fallback
│   ├── seed.js               # Auto-seeds 5 products, 4 customers (2 Rams), 2 orders
│   ├── server.js             # Clean 28-line Express entrypoint
│   └── .env.example
│
└── frontend/                 # React 19 + Vite + Tailwind CSS PWA (JavaScript)
    ├── src/
    │   ├── components/
    │   │   ├── VoiceDock.jsx           # Language pills, 72px mic, TTS, Undo, Type box
    │   │   ├── ConfirmCommandSheet.jsx # Verify transcript, edit rates, apply discount
    │   │   ├── StockTab.jsx            # Stock cards + Add & Update Price/Stock modals
    │   │   ├── CustomersTab.jsx        # Buyer balances, Add/Edit Phone, tap for ledger
    │   │   ├── CustomerLedgerSheet.jsx # Full buyer history, due dates, Print/PDF/WhatsApp
    │   │   └── InvoicesTab.jsx         # Order cards, PDF bills, conditional WhatsApp
    │   ├── lib/
    │   │   ├── api.js                  # Fetch client talking to backend REST API
    │   │   ├── audioWav.js             # Converts browser audio to 16kHz mono WAV
    │   │   ├── constants.js            # Shared order type badge styles
    │   │   └── pdfGenerator.js         # Single-page PDF bills, statements & WhatsApp links
    │   └── App.jsx
    └── .env.example
```

---

## One-Command Docker Start (Recommended for Judges)

No `.env` file or secret API keys are required to start and explore the full app (MongoDB auto-seeds sample products, customers, and invoices, and typed commands work out of the box):

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser and click **Get Started**.

*(Optional)* To enable live mic speech-to-text with Wispr Flow / Groq Whisper, copy `.env.example` to `.env` and set `WISPR_FLOW_API_KEY` or `GROQ_API_KEY` before running `docker compose up --build`.

---

## How to Run Locally Without Docker

1. **Start MongoDB** (local MongoDB or Atlas URI in `backend/.env`):
   ```bash
   brew services start mongodb-community
   ```
2. **Install dependencies:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
3. **Configure environment files:**
   - `backend/.env` — set `MONGODB_URI`, `WISPR_FLOW_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`
   - `frontend/.env` — set `VITE_API_URL=http://localhost:5001`
4. **Run Backend & Frontend (2 terminals):**
   - Terminal 1 (Backend on port `5001`):
     ```bash
     cd backend && npm run dev
     ```
   - Terminal 2 (Frontend on port `5173`):
     ```bash
     cd frontend && npm run dev
     ```
