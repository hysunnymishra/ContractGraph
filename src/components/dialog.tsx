"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({ title, description, onClose, children, className = "" }: {
  title: string; description: string; onClose: () => void; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);
  return <dialog ref={ref} className={"dialog " + className} onCancel={onClose} aria-labelledby="dialog-title" aria-describedby="dialog-description"
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-content">
      <button type="button" className="icon-button dialog-close" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
      <h2 id="dialog-title">{title}</h2>
      <p id="dialog-description" className="muted">{description}</p>
      {children}
    </div>
  </dialog>;
}
