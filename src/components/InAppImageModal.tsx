import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { closeInAppImage, subscribeInAppImage, type InAppImageState } from "../lib/toyLinks";
import { IconButton } from "./ui";

export function InAppImageModal() {
  const [image, setImage] = useState<InAppImageState | null>(null);

  useEffect(() => subscribeInAppImage(setImage), []);

  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeInAppImage();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [image]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.title || "官方原图预览"}
      className="fixed inset-0 z-[120] flex flex-col bg-black/92 text-white backdrop-blur-sm"
    >
      <header className="safe-top safe-x flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <p className="truncate text-[13.5px] font-extrabold">{image.title || "官方原图预览"}</p>
        <IconButton
          size="md"
          variant="ghost"
          label="关闭预览"
          onClick={closeInAppImage}
          className="!text-white hover:!bg-white/15"
        >
          <X className="size-5" />
        </IconButton>
      </header>
      <div
        className="safe-bottom safe-x flex-1 overflow-auto p-2"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeInAppImage();
        }}
      >
        <img
          src={image.src}
          alt={image.title || "官方原图"}
          className="mx-auto block h-auto max-w-none min-w-full rounded-[12px] sm:max-w-full sm:min-w-0"
        />
      </div>
    </div>
  );
}
