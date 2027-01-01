import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../lib/log';
import { useI18n } from '../lib/i18n';

function Recovery({ reset }: { reset: () => void }) {
  const { t } = useI18n();
  return <div className="empty"><h2>{t('error')}</h2><button onClick={reset}>{t('recover')}</button></div>;
}
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, _info: ErrorInfo) { reportError(error, 'react'); }
  render() { return this.state.failed ? <Recovery reset={() => this.setState({ failed: false })}/> : this.props.children; }
}
