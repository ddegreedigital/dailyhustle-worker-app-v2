import { Component, ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface BoundaryProps {
  children: ReactNode;
  onBack: () => void;
}

interface BoundaryState {
  failed: boolean;
}

/**
 * If one page fails (for example an unexpected reply from the server), only
 * that page shows a message; the menu and the rest of the console keep
 * working. Moving to another page clears it.
 */
class Boundary extends Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    console.error("Page failed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        className="card"
        role="alert"
        style={{ maxWidth: 560, margin: "48px auto", padding: 24, textAlign: "center" }}
      >
        <h1 className="h4" style={{ marginBottom: 8 }}>
          This page couldn&apos;t load
        </h1>
        <p className="text-muted" style={{ marginBottom: 16 }}>
          Something in the data it received wasn&apos;t as expected. Nothing was changed. Try
          again, or go back.
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={this.props.onBack}
          >
            Go back
          </button>
        </div>
      </div>
    );
  }
}

export default function PageBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <Boundary key={pathname} onBack={() => navigate(-1)}>
      {children}
    </Boundary>
  );
}
