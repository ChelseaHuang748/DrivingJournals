import * as Burnt from "burnt";

type ToastPreset = "done" | "error" | "none";

export function showAppToast(
  message: string,
  options?: {
    title?: string;
    preset?: ToastPreset;
  },
): void {
  const title = options?.title ?? message;
  const body = options?.title ? message : undefined;

  try {
    Burnt.toast({
      title,
      message: body,
      preset: options?.preset ?? "none",
      haptic: options?.preset === "error" ? "error" : "none",
    });
  } catch (error) {
    console.warn("[toast]", title, body ?? "", error);
  }
}

export function showAppErrorToast(message: string): void {
  showAppToast(message, { preset: "error" });
}

export function showAppSuccessToast(message: string): void {
  showAppToast(message, { preset: "done" });
}
