import { toast } from "sonner";

/** Consistent, human-friendly feedback copy for Kaduna Explorer actions. */
export const notify = {
  success(title, description = "Your changes have been saved successfully.") {
    return toast.success(title, { description, duration: 4200 });
  },
  error(
    title = "We couldn't complete that",
    description = "Please try again. If the problem continues, check your connection.",
  ) {
    return toast.error(title, { description, duration: 5600 });
  },
  warning(title, description) {
    return toast.warning(title, { description, duration: 5000 });
  },
  info(title, description) {
    return toast.info(title, { description, duration: 4200 });
  },
  promise(promise, messages) {
    return toast.promise(promise, messages);
  },
  undo(
    title,
    onUndo,
    description = "You can reverse this action for a few seconds.",
  ) {
    return toast(title, {
      description,
      duration: 6500,
      action: {
        label: "Undo",
        onClick: onUndo,
      },
    });
  },
  dismiss(id) {
    return toast.dismiss(id);
  },
};
