import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { hasError: boolean };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-sm text-muted-foreground">
          Terjadi kesalahan pada halaman. Muat ulang untuk melanjutkan.
        </div>
      );
    }

    return this.props.children;
  }
}
