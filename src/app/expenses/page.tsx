"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingSpinner } from "@/components/ui";

/** إعادة توجيه للتوافق — الصفحة الجديدة: /cashflow */
export default function ExpensesRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/cashflow");
  }, [router]);
  return <LoadingSpinner />;
}
