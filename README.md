# ⚙️ KrishiHaat — Server

The backend API powering KrishiHaat, a farm-to-home harvest pre-order platform. Handles authentication, harvest management, orders, payments, and more.

🌐 **Live API:** https://krishihaat-server-n6nw.onrender.com

## ✨ Features

- 🔐 Authentication & role-based authorization
- 👤 User and operator management
- 🌱 Crop and harvest batch management
- 🛒 Order processing
- 💳 Stripe payment integration
- 📦 Inventory and delivery management
- 📊 Admin analytics and dashboards
- 🤖 Google Gemini AI integration
- 🛡️ Request validation and protected APIs

## 🛠️ Tech Stack

- Node.js
- Express.js 5
- TypeScript
- MongoDB & Mongoose
- Better Auth
- JWT
- Zod
- Stripe
- Google Gemini API

## 🚀 Getting Started

```bash
git clone https://github.com/maksudurrhmn/KrishiHaat-Server.git
cd KrishiHaat-Server
npm install
```

Create a `.env` file with the required environment variables, then run:

```bash
npm run dev
```

Server runs at http://localhost:5000

## 📦 Available Scripts

| Command         | Description        |
| --------------- | ------------------ |
| `npm run dev`   | Development server |
| `npm run build` | Compile TypeScript |
| `npm start`     | Production server  |

## 🗄️ Main Collections

- 👤 Users
- 🌾 Crops
- 📦 Batches
- 🛒 Orders
- 💳 Payments

## 🔗 Related Repository

💻 [KrishiHaat Client](https://github.com/maksudurrhmn/KrishiHaat-Client)

---

💚 **Connecting farms to homes, one harvest at a time.**
