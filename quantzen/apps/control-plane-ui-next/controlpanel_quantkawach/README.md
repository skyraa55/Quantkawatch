# QuantKawach Control Panel

> **Post-Quantum Cryptography Security Management System**
> A full-featured, enterprise-grade frontend control panel for managing PQC vault security — with role-based access control, policy management, identity registries, and real-time telemetry.

---

## 🚀 Getting Started

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🔐 Authentication & Access Control

The system has **two distinct roles**: Super Admin and Admin. Each has a different login path and access level.

---

### 👑 Super Admin Access

The Super Admin account is **predefined** — no registration required.

| Field    | Value                          |
|----------|-------------------------------|
| Email    | `superadmin@quantkawach.io`   |
| Password | `SuperAdmin@2026`             |

**Super Admin can:**
- Access **all 11 pages** of the control panel
- Visit the exclusive **Admin Management** page (appears at the top of the sidebar)
- **Approve or reject** pending admin registration requests
- **Grant or revoke** specific page permissions per admin (via Permission Matrix)
- **Suspend or reactivate** admin accounts

**Login flow:**
1. Go to the login page → enter Super Admin credentials → click **Sign In**
2. Enter any 6 digits on the 2FA screen (demo mode)
3. Choose device trust level → **Confirm & Access Vault**
4. You land on the dashboard with a **golden "SUPER ADMIN" badge** in the sidebar and topbar

---

### 🧑‍💼 Normal Admin Access

Admins must **register** and wait for Super Admin approval before they can log in.

#### Step 1 – Register
1. On the login page, click **"Apply for access"**
2. Fill in: First Name, Last Name, Business Email, Phone, Organization, Role, Password
3. Click **"Submit Access Request"**
4. A **pending approval screen** will be shown — the admin cannot log in yet

#### Step 2 – Approval (done by Super Admin)
1. Super Admin logs in → goes to **Admin Management** in the sidebar
2. On the **"Pending Requests"** tab, clicks **"Approve"** next to the admin's request
3. The admin is now approved with a **default password of `Admin@1234`**

#### Step 3 – Configure Permissions (Super Admin)
1. In Admin Management → go to **"Permission Matrix"** tab
2. Select the admin from the row of buttons at the top
3. Toggle which pages they can access — changes apply **immediately**

#### Step 4 – Admin Logs In
1. Admin visits the login page, uses their email and the password (`Admin@1234` by default)
2. Completes 2FA (any 6 digits) and device trust steps
3. Logs into the dashboard — **only sees the pages they've been granted**
4. A **blue "ADMIN" badge** appears in the sidebar and topbar

---

## 📋 Pre-seeded Demo Accounts

Two approved admin accounts are seeded by default for quick testing:

| Name             | Email                           | Password     | Permissions Granted                              |
|------------------|---------------------------------|--------------|--------------------------------------------------|
| Ankit Verma      | `ankit.verma@securepay.in`     | `Admin@1234` | Dashboard, Transactions, Security Events, Policies |
| Sneha Kulkarni   | `sneha.k@qfinance.io`          | `Admin@5678` | Dashboard, Crypto, Keys, Devices, Sessions       |

Two pending requests are also pre-seeded (Rahul Sharma, Priya Mehta) for testing the approval flow.

---

## 🗂️ Pages Overview

| Page               | Route              | Description                                            |
|--------------------|--------------------|--------------------------------------------------------|
| Dashboard          | `/dashboard`       | Real-time vault telemetry, transactions, security events |
| Transactions       | `/transactions`    | Full transaction log with filters and status badges    |
| Security Events    | `/security-events` | Live threat feed and anomaly log                       |
| Services           | `/services`        | Registered microservices with policy mapping           |
| Policies           | `/policies`        | Per-channel policy sets (Netbanking, UPI, Cards)       |
| Crypto             | `/crypto`          | NIST-approved PQC algorithm registry                   |
| Keys               | `/keys`            | Key registry with environment scoping                  |
| Identities         | `/identities`      | User-device-key mapping registry with vault hygiene    |
| Devices            | `/devices`         | Hardware device registry with TPM status               |
| Sessions           | `/sessions`        | Active session tracking                                |
| Step-Up            | `/step-up`         | Step-up token management                               |
| Admin Management   | `/admin-management`| **Super Admin only** — approve admins, manage permissions |

---

## 🏗️ Project Structure

```
frontend/
├── public/
│   └── logo.png                  # Logo used across all pages
├── src/
│   ├── store.ts                  # Zustand store: auth, RBAC, admin data, transactions
│   ├── App.tsx                   # Route guards, protected routes, pending screen
│   ├── components/
│   │   ├── DashboardLayout.tsx   # Sidebar, topbar, role-aware nav
│   │   └── SessionTimeoutModal.tsx
│   └── pages/
│       ├── LoginPage.tsx         # Role detection login
│       ├── RegistrationPage.tsx  # Admin registration with pending flow
│       ├── TwoFactorPage.tsx     # OTP verification (demo: any 6 digits)
│       ├── DeviceTrustPage.tsx   # Device trust confirmation
│       ├── AdminManagementPage.tsx  # Super Admin panel
│       ├── ControlCenterPage.tsx    # Dashboard
│       └── ...                   # All other dashboard pages
```

---

## 🔑 How Permissions Work

Permissions are stored as an **array of route slugs** per admin:

```ts
// Example admin with limited access:
permissions: ['dashboard', 'transactions', 'policies']
```

- The **sidebar only renders** nav items for slugs in this array
- **Route guards** (`<ProtectedRoute>`) in `App.tsx` redirect to `/dashboard` if an admin tries to directly navigate to a locked URL
- Super Admins bypass all permission checks

---

## ⚙️ Tech Stack

| Layer       | Technology                          |
|-------------|-------------------------------------|
| Framework   | React 18 + TypeScript               |
| State       | Zustand                             |
| Routing     | React Router v6                     |
| Styling     | Tailwind CSS                        |
| Charts      | Recharts                            |
| Build Tool  | Vite                                |
| Icons       | Material Symbols (Google Fonts)     |
| Typography  | Manrope (headings) · Inter (body)   |

---

## 📝 Notes

- **This is a frontend-only demo.** All data is in-memory via Zustand and resets on page refresh.
- The 2FA OTP screen accepts **any 6-digit code** — it's simulated.
- Default admin password after Super Admin approval is `Admin@1234`.
- Session auto-logout triggers after **5 minutes of inactivity**.
