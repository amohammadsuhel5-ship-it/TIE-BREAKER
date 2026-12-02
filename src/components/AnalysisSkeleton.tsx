export function AnalysisSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Analyzing decision"
      className="space-y-6 animate-pulse"
    >
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-3">
        <div className="h-3.5 w-36 bg-[#E2E8F0] rounded" />
        <div className="h-7 w-2/3 bg-[#E2E8F0] rounded" />
        <div className="h-4 w-full max-w-2xl bg-[#F1F5F9] rounded" />
        <div className="pt-2 flex items-center gap-2">
          <div className="h-8 w-28 bg-[#E2E8F0] rounded-lg" />
          <div className="h-8 w-32 bg-[#F1F5F9] rounded-lg" />
          <div className="h-8 w-28 bg-[#F1F5F9] rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[0, 1].map((col) => (
          <div
            key={col}
            className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5"
          >
            <div className="space-y-2 pb-4 border-b border-[#E4E7EC]">
              <div className="h-5 w-44 bg-[#E2E8F0] rounded" />
              <div className="h-3.5 w-3/4 bg-[#F1F5F9] rounded" />
            </div>
            <div className="space-y-3">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="space-y-1.5">
                  <div className="h-4 w-4/5 bg-[#E2E8F0] rounded" />
                  <div className="h-3 w-full bg-[#F1F5F9] rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
