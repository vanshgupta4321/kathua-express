export default function Loading() {
  return (
    <div
      className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-5 animate-pulse"
      aria-busy="true"
      aria-label="Loading content"
    >
      <div className="h-7 w-48 rounded-xl bg-gray-200/80 dark:bg-white/10" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-gray-200/70 dark:bg-white/5"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 h-80 rounded-3xl bg-gray-200/70 dark:bg-white/5" />
        <div className="lg:col-span-4 space-y-4">
          <div className="h-44 rounded-3xl bg-gray-200/70 dark:bg-white/5" />
          <div className="h-44 rounded-3xl bg-gray-200/70 dark:bg-white/5" />
        </div>
      </div>
    </div>
  );
}
