import { Link, Navigate, Route, Routes } from "react-router-dom";
import { ChannelPage } from "./pages/ChannelPage";
import { HomePage } from "./pages/HomePage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { CHANNELS } from "./types/transaction";

function findChannel(key: (typeof CHANNELS)[number]["key"]) {
  const channel = CHANNELS.find((item) => item.key === key);
  if (!channel) {
    throw new Error(`Unknown channel: ${key}`);
  }
  return channel;
}

export default function App() {
  return (
    <div className="app-shell">
      <header className="top-nav">
        <div>
          <h1>QuantZen Customer Banking Portal</h1>
          <p>Production-style multi-channel simulation with gateway-native enforcement.</p>
        </div>
        <nav>
          <Link to="/">Home</Link>
          <Link to="/netbanking">Netbanking</Link>
          <Link to="/upi">UPI</Link>
          <Link to="/credit-card">Credit Card</Link>
          <Link to="/debit-card">Debit Card</Link>
          <Link to="/transactions">Transactions</Link>
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/send" element={<Navigate to="/netbanking" replace />} />
        <Route path="/netbanking" element={<ChannelPage config={findChannel("netbanking")} />} />
        <Route path="/upi" element={<ChannelPage config={findChannel("upi")} />} />
        <Route path="/credit-card" element={<ChannelPage config={findChannel("credit-card")} />} />
        <Route path="/debit-card" element={<ChannelPage config={findChannel("debit-card")} />} />
        <Route path="/transactions" element={<TransactionsPage />} />
      </Routes>
    </div>
  );
}
