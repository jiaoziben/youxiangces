# AntNet Mock Backend

This is a simple Node.js + Express mock backend that provides REST APIs to support the `cs1.html` frontend demo.

Features:
- File-based JSON storage (`data.json`) for employees, conversations, messages, sent and drafts.
- REST endpoints to read/create conversations/messages, manage drafts, sent items, and history.
- Optional SMTP send via `nodemailer` when `SMTP_HOST` is provided in environment variables.

Quick start:

1. Install dependencies:

```bash
cd server
npm install
```

2. (Optional) Create `.env` from `.env.example` and fill SMTP credentials if you want real email sending.

3. Run server:

```bash
npm start
```

4. Default port: `3000`. The frontend can call endpoints under `http://localhost:3000/api/...`.

Important notes:
- This is a demo/mock server. For production, replace file-based storage with a real database and secure the SMTP credentials.
- Endpoints are intentionally simple and easy to extend.
