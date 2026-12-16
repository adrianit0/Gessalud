"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The diary moved to the home route ("/"); old links land there. */
export default function DiaryRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}
