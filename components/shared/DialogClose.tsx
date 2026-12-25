import React from 'react';
import { X } from 'lucide-react';

/** The way out of a pop-up: one square button at its top right, a full touch
 *  target. It takes its own line, so it never sits over the pop-up's words. */
const DialogClose: React.FC<{ label: string; onClose: () => void }> = ({ label, onClose }) => (
  <div className="-mr-3 -mt-3 mb-1 flex justify-end">
    <button type="button" className="btn btn-icon min-h-11 min-w-11" aria-label={label} onClick={onClose}>
      <X size={20} aria-hidden="true" />
    </button>
  </div>
);

export default DialogClose;
