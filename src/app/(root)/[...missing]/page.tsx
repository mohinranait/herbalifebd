import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Every address that no other page answers to. Without this the "not found" page would
// stand alone, without the header, the search and the footer of the shop.
export function generateMetadata(): Metadata {
  notFound();
}

export default function MissingPage() {
  notFound();
}
