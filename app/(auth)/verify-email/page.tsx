import { Suspense } from "react";
import OtpVerification from "@/components/OtpVerification";

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OtpVerification />
    </Suspense>
  );
}
