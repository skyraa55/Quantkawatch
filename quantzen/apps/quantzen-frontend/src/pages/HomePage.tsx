import { Link } from "react-router-dom";
import { CHANNELS } from "../types/transaction";

export function HomePage() {
  return (
    <section className="landing-grid">
      <header className="landing-header">
        <h2>Customer Banking Portal</h2>
        <p>Select a channel to initiate a protected transaction through Kong and QuantZen.</p>
      </header>
      <div className="channel-grid">
        {CHANNELS.map((channel) => (
          <Link to={channel.route} key={channel.key} className="channel-card">
            <span className="channel-icon">{channel.icon}</span>
            <h3>{channel.title}</h3>
            <p>{channel.subtitle}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
