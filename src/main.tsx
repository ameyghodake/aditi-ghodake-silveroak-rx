import React, { Component, type ErrorInfo, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { MotionProvider } from "./motion/MotionProvider";
import "./styles.css";
import "./styles/homepage-sections.css";
import "./styles/motion.css";

type BoundaryState = { hasError: boolean };

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Silver Oak homepage failed to render.", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="startup-error" role="alert">
          <p className="eyebrow dark">SILVER OAK DENTAL CLINIC</p>
          <h1>We could not open the homepage.</h1>
          <p>Your saved prescription data has not been changed. Reload the page or open the clinical workspace directly.</p>
          <div className="startup-error-actions">
            <button type="button" onClick={() => window.location.reload()}>Reload homepage</button>
            <a href="./prescription-runtime.html">Open prescription workspace</a>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

const root = document.getElementById("root");

if (!root) {
  throw new Error("Required #root application element was not found.");
}

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <MotionProvider>
        <App />
      </MotionProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
);
