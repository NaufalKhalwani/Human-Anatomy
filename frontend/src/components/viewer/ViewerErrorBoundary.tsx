import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ViewerErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "WebGL 3D rendering encountered an unexpected error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Anatomy 3D Viewer Error:", error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "" });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--canvas-bg)] p-6 text-center">
          <div className="max-w-md rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              3D Viewport Unavailable
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {this.state.message}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Anatomical search, system lists, and clinical metadata remain accessible in the side panels.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="mt-4 inline-flex items-center gap-2 rounded border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-slate-950 hover:bg-[var(--accent-primary-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload 3D Viewport
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
