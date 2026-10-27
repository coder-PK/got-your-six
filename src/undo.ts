import { save } from "./store.js";
import { toast } from "./toast.js";

/** Remove something from a list, with a few seconds to take it back. */
export function removeWithUndo<T>(list: T[], item: T, message: string): void {
  const index = list.indexOf(item);
  if (index < 0) return;
  list.splice(index, 1);
  save();
  toast(message, {
    action: {
      label: "Undo",
      run: () => {
        list.splice(Math.min(index, list.length), 0, item);
        save();
      },
    },
  });
}
