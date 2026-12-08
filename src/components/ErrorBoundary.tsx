import { Component, type ErrorInfo, type ReactNode } from "react";
import { Link } from "react-router-dom";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Veyera page error:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="page notfound" role="alert">
          <p className="eyebrow">Something broke</p>
          <h1 className="display-sm">This page hit a bump.</h1>
          <p className="muted">
            The rest of the showroom still works. Try again, or start from the
            inventory.
          </p>
          <div className="error-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => this.setState({ error: null })}
            >
              Try again
            </button>
            <Link className="btn btn-ghost" to="/">
              Go home
            </Link>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
