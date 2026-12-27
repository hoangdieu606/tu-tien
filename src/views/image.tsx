import { createContext, useContext } from "hono/jsx";
import { mediaKey } from "../db/catalog";

export const PublicSettings = createContext({
  media: "/tu-tien/media/",
  client: "",
  local: false,
  turnstile: "",
});

export function StoryImage({ file, className }: { file: string; className?: string }) {
  const { media } = useContext(PublicSettings);
  const src = (mediaKey.test(file) ? media : "/tu-tien/assets/") + file;
  return <img class={className} loading="lazy" decoding="async" alt="" src={src} />;
}
