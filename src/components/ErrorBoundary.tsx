import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi gangguan saat memuat data pustaka.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.message;
      try {
        const obj = JSON.parse(this.state.message);
        if (obj && obj.error) {
          parsedMsg = `${obj.operationType?.toUpperCase() || 'DATA'} (${obj.path || '-'}): ${obj.error}`;
        }
      } catch {
        // Keep raw message
      }

      return (
        <div className="min-h-screen bg-[#F8F6F1] text-[#1C1A17] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2DDD2] rounded-xl p-8 space-y-4">
            <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
              Pemulihan Sesi Pustaka
            </p>
            <h2 className="text-2xl font-semibold text-[#1C1A17]">
              Terjadi kendala saat menyinkronkan data
            </h2>
            <p className="text-sm text-[#5C564E] leading-relaxed break-words">
              {parsedMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
