"use client";

import { Toaster } from "sonner";

export function AppToaster() {
  return <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: "#141a17", border: "1px solid rgba(215,236,224,.12)", color: "#e8eee9", fontSize: 12 } }} />;
}
