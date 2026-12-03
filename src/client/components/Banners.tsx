import { COPY } from '../copy';
import type { Me } from '../api';

/** Persistent demo banners. Demo mode shows on every owner screen; the throwaway banner on throwaway accounts. */
export function DemoBanners({ me }: { me: Me | null }) {
  if (!me?.demoMode) return null;
  return (
    <div>
      <div role="status" className="bg-amber-500 px-4 py-1.5 text-center text-sm font-semibold text-slate-950">
        {COPY.demo.banner}
      </div>
      {me.email === null && (
        <div role="status" className="bg-violet-700 px-4 py-1.5 text-center text-sm font-medium text-white">
          {COPY.demo.throwawayBanner}
        </div>
      )}
    </div>
  );
}
