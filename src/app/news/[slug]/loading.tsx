export default function ArticleLoading() {
  return (
    <div
      className="max-w-3xl mx-auto px-3 sm:px-6 py-6 space-y-5 animate-pulse"
      aria-busy="true"
      aria-label="Loading article"
    >
      <div className="h-9 w-36 rounded-full bg-gray-200/80 dark:bg-white/10" />
      <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden">
        <div className="aspect-[16/9] w-full bg-gray-200/70 dark:bg-white/5" />
        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <div className="h-6 w-24 rounded-full bg-gray-200/80 dark:bg-white/10" />
            <div className="h-6 w-20 rounded-full bg-gray-200/80 dark:bg-white/10" />
          </div>
          <div className="h-8 w-5/6 rounded-xl bg-gray-200/80 dark:bg-white/10" />
          <div className="h-4 w-full rounded-lg bg-gray-200/70 dark:bg-white/5" />
          <div className="h-4 w-11/12 rounded-lg bg-gray-200/70 dark:bg-white/5" />
          <div className="h-4 w-4/5 rounded-lg bg-gray-200/70 dark:bg-white/5" />
        </div>
      </div>
    </div>
  );
}
