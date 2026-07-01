import { useRef, useState } from 'react';

// Disables itself the instant it's clicked and shows a spinner until the
// async onClick settles. The inFlightRef guard blocks a second click that
// fires before React has re-rendered the disabled state (rapid double-click).
export default function LoadingButton({ onClick, children, className = 'btn btn-primary', disabled, ...rest }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  async function handleClick(e) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsSubmitting(true);
    try {
      await onClick(e);
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <button className={className} onClick={handleClick} disabled={disabled || isSubmitting} {...rest}>
      {isSubmitting && <span className="spinner" />}
      {children}
    </button>
  );
}
