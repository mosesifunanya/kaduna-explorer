"use client";

import { Toaster } from "sonner";
import { CheckCircle2, AlertCircle, AlertTriangle, Info } from "lucide-react";

/** One branded notification surface shared by every route. */
export default function AppToaster() {
  return (
    <Toaster
      position="top-right"
      theme="system"
      closeButton
      richColors={false}
      expand
      visibleToasts={4}
      duration={4200}
      gap={12}
      offset="18px"
      icons={{
        success: <CheckCircle2 size={21} strokeWidth={2.2} />,
        error: <AlertCircle size={21} strokeWidth={2.2} />,
        warning: <AlertTriangle size={21} strokeWidth={2.2} />,
        info: <Info size={21} strokeWidth={2.2} />,
      }}
      toastOptions={{
        classNames: {
          toast: "ke-toast",
          title: "ke-toast-title",
          description: "ke-toast-description",
          actionButton: "ke-toast-action",
          cancelButton: "ke-toast-cancel",
          closeButton: "ke-toast-close",
          success: "ke-toast-success",
          error: "ke-toast-error",
          warning: "ke-toast-warning",
          info: "ke-toast-info",
        },
      }}
    />
  );
}
