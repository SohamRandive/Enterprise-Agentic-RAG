import type { ReactNode } from "react";
import { Nav } from "@/components/ui/Nav";

/** The earlier 3D story, console and eval runner keep their own navigation. */
export default function ClassicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Nav />
      {children}
    </>
  );
}
