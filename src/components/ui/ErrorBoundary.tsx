'use client';

import React from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
          <h2 className="text-xl font-bold text-studio-ink dark:text-white">
            حدث خطأ غير متوقع / Something went wrong
          </h2>
          <p className="mt-2 max-w-md text-sm text-neutral-500">
            يرجى تحديث الصفحة لإعادة تحميل المعرض.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-full bg-studio-ink px-6 py-2.5 text-xs font-bold text-white dark:bg-white dark:text-studio-ink"
          >
            إعادة التحميل / Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
