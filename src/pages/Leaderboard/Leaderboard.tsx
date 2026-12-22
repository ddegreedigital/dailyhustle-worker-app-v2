import React from "react";
import { Link } from "react-router-dom";

function Leaderboard() {
  return (
    <div>
      <div className="ph">
        <div>
          <h1>Leaderboard</h1>
          <p>See top earners on DailyHustle.</p>
        </div>
        <span className="bd">Coming soon</span>
      </div>

      <div className="dh-card dh-empty">
        <i
          className="bi bi-trophy"
          style={{ fontSize: 40, color: "var(--redink)", display: "block", marginBottom: 12 }}
          aria-hidden="true"
        />
        <h2 style={{ marginBottom: 6 }}>Page is coming soon</h2>
        <p className="dh-mute" style={{ marginBottom: 16 }}>
          Keep hustling — top earners will be ranked here soon!
        </p>
        <Link to="/dashboard/tasks" className="dh-btn p">
          Find tasks
        </Link>
      </div>
    </div>
  );
}

export default Leaderboard;
