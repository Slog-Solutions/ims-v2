import { Component, Fragment } from 'react';

class RenderErrorBoundary extends Component {
  state = { hasError: false, retryKey: 0 };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Page render failed', error, errorInfo);
  }

  handleRetry = () => {
    this.setState(({ retryKey }) => ({ hasError: false, retryKey: retryKey + 1 }));
  };

  render() {
    const {
      children,
      className = 'card-farm p-4 text-center',
      title = 'This page could not be displayed',
      message = 'An unexpected rendering error occurred. Try again or reload the page.',
      retryLabel = 'Try again',
      onRetry,
    } = this.props;

    if (this.state.hasError) {
      return (
        <div className={className} role="alert">
          <h2 className="h5 fw-bold mb-2">{title}</h2>
          <p className="text-muted mb-3">{message}</p>
          <button
            type="button"
            className="btn btn-primary-farm press-scale"
            onClick={onRetry || this.handleRetry}
          >
            {retryLabel}
          </button>
        </div>
      );
    }

    return <Fragment key={this.state.retryKey}>{children}</Fragment>;
  }
}

export default RenderErrorBoundary;
