import type { Metadata } from "next";
import { ConsoleApp } from "@/components/console/ConsoleApp";

export const metadata: Metadata = {
  title: "Agent console",
  description: "Chat with the LangGraph agent and inspect its route, reasoning steps and retrieved sources in 3D.",
};

export default function ConsolePage() {
  return <ConsoleApp />;
}
