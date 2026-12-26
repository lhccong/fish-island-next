import { useStore } from 'zustand';
import { VerificationDialog } from '@/features/auth';
import { verification } from '@/app/config/auth';

export function AccountVerification() {
  const challenge = useStore(verification.store, (state) => state.challenge);
  if (!challenge) return null;
  return (
    <VerificationDialog
      port={challenge.port}
      onClose={() => challenge.finish(false)}
      onVerified={() => challenge.finish(true)}
    />
  );
}
