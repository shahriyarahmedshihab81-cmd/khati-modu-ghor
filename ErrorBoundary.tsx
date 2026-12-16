import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'অপ্রত্যাশিত একটি ত্রুটি ঘটেছে।' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F2] p-6">
          <div className="max-w-md w-full bg-white border border-[#143D28]/15 rounded-2xl p-8 text-center">
            <h2 className="text-xl font-bold text-[#143D28] mb-3">সাময়িক ত্রুটি দেখা দিয়েছে</h2>
            <p className="text-sm text-[#142419]/75 mb-6 break-words">
              {this.state.message.startsWith('{')
                ? 'ডাটাবেস অনুমতি বা সংযোগ যাচাই করতে সমস্যা হয়েছে। অনুগ্রহ করে পৃষ্ঠাটি রিলোড করুন।'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#143D28] text-white text-sm font-medium rounded-lg hover:bg-[#0F2E1E] transition-colors"
            >
              পুনরায় লোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
