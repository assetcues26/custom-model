import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * A photo shown large over the whole page. Closes with Escape, the X, or a click beside the photo.
 * Placed directly in <body>: inside the animated page container it could not cover the whole window.
 */
export default function ImageLightbox({ src, alt, onClose }) {
  const closeRef = useRef(null);

  // Keyboard users land on the X, and return to the photo they opened.
  useEffect(() => {
    const openedFrom = document.activeElement;
    closeRef.current?.focus();
    return () => openedFrom?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      // The X is the only control here, so Tab must not reach the page behind it.
      if (event.key === 'Tab') {
        event.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="image-lightbox no-print" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <button
        ref={closeRef}
        type="button"
        className="image-lightbox__close"
        onClick={onClose}
        aria-label="Close image preview"
      >
        <X size={22} />
      </button>
      <img src={src} alt={alt} className="image-lightbox__img" onClick={(event) => event.stopPropagation()} />
    </div>,
    document.body,
  );
}
