"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// This page has been moved to /games/ouija/my-boards
export default function MyOuijaRedirectPage() {
  const router = useRouter();
  
  // Redirect to the new location
  useEffect(() => {
    router.replace('/games/ouija/my-boards');
  }, [router]);

  // Display loading message while redirecting
  return (
    <div className="flex justify-center items-center h-screen">
      <div className="text-center">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p className="mt-4">Redirecting to new location...</p>
      </div>
    </div>
  );
}
