import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Detail from "@/components/Detail";
import { getOpportunities, getOpportunity } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return getOpportunities().map((o) => ({ id: o.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const o = getOpportunity((await params).id);
  if (!o) return {};
  return { title: `${o.title} — Openly`, description: o.summary_uk };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const o = getOpportunity((await params).id);
  if (!o) notFound();
  return <Detail o={o} />;
}
