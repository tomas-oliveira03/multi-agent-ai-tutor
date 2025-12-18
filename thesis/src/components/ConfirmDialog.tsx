interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDestructive?: boolean;
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  isDestructive = false,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        onClick={onCancel}
      />

      {/* Dialog */}
      <div className="relative bg-gradient-to-br from-slate-800 to-slate-900 rounded-3xl border border-white/10 shadow-2xl max-w-md w-full mx-4 overflow-hidden">
        {/* Decorative gradient border top */}
        <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-red-500 to-rose-600" />

        <div className="p-8">
          {/* Icon */}
          <div className="h-14 w-14 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-rose-500/20 to-red-600/20 flex items-center justify-center">
            <svg
              className="h-7 w-7 text-rose-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>

          {/* Title */}
          <h3 className="text-xl font-bold text-white mb-3 text-center">
            {title}
          </h3>

          {/* Message */}
          <p className="text-slate-300 text-sm leading-relaxed text-center mb-8">
            {message}
          </p>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              {cancelText}
            </button>
            <button
              onClick={onConfirm}
              className={`flex-1 px-5 py-3.5 rounded-xl text-white text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] ${
                isDestructive
                  ? "bg-gradient-to-r from-rose-500 to-red-600 hover:shadow-xl hover:shadow-rose-500/30"
                  : "bg-gradient-to-r from-cyan-500 to-violet-500 hover:shadow-xl hover:shadow-cyan-500/30"
              }`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
